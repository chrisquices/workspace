"""Known PCM samples, CBR MP3 playback and embedded artwork selection."""
from array import array
import json
import math
import struct
import subprocess
import unittest

from media import BLUE, GREEN, RED, ffmpeg, png, wav
from support import PreviewCase, arguments


class Waveforms(PreviewCase):
    def test_selected_intervals_use_both_channels_without_averaging_them(self):
        pairs = [(32000, -32000), (8192, 16384), (-16384, -8192), (0, 0), (24576, -32768), (1000, 1000)]
        samples = b"".join(struct.pack("<hh", *pair) * 2000 for pair in pairs)
        source = wav(self.root / "stereo.wav", samples, channels=2)

        out = self.preview("waveform-data-from-audio", source, "peaks.json", start_time=0.25, end_time=1.25)

        self.assertEqual(json.loads(out.read_bytes()), {
            "duration": 1, "points": 4, "peaks": [[0.25, 0.5], [-0.5, -0.25], [0, 0], [-1, 0.75]],
        })

    def test_fractional_sample_boundaries_exclude_audio_outside_the_window(self):
        # At 8 kHz the requested range is [0.5, 8000.5) in sample coordinates.
        samples = struct.pack("<hh", -32768, -8192) + bytes(7998 * 2) + struct.pack("<hh", 16384, 32767)
        source = wav(self.root / "edges.wav", samples)

        out = self.preview("waveform-data-from-audio", source, "peaks.json", start_time="0.0000625",
                           end_time=1.0000625, waveform_points=2)

        self.assertEqual(json.loads(out.read_bytes())["peaks"], [[-0.25, 0], [0, 0.5]])

    def test_more_points_than_samples_repeat_the_playing_sample_across_output_buffers(self):
        source = wav(self.root / "steps.wav", struct.pack("<h", -16384) * 4000 + struct.pack("<h", 8192) * 4000)

        out = self.preview("waveform-data-from-audio", source, "peaks.json", waveform_points=16000)

        data = json.loads(out.read_bytes())
        self.assertEqual(data["points"], 16000)
        self.assertEqual(data["peaks"], [[-0.5, -0.5]] * 8000 + [[0.25, 0.25]] * 8000)

    def test_waveform_image_maps_peak_ranges_and_colors_to_pixels(self):
        samples = struct.pack("<hh", -16384, 16384) * 4000 + struct.pack("<hh", 0, 8192) * 4000
        source = wav(self.root / "levels.wav", samples, channels=2)

        image = self.webp("waveform-image-from-audio", source, "out.webp", (64, 33),
                          waveform_color="#Ff000080", background_color="#00ff00")

        self.assert_color(image, 16, 16, RED, alpha=128)
        self.assert_color(image, 48, 24, GREEN)
        for column, expected in [(16, range(8, 25)), (48, range(12, 17))]:
            self.assertEqual([y for y in range(33) if image.pixel(column, y)[3] == 128], list(expected))

    def test_output_too_large_for_the_volume_fails_without_writing(self):
        source = wav(self.root / "silent.wav", bytes(16000))

        self.reject("waveform-data-from-audio", source, "out.json", "output-failed",
                    "--waveform-points", waveform_points=9007199254740991)

    def test_invalid_float_samples_fail_without_replacing_existing_previews(self):
        source = self.root / "invalid.wav"
        ffmpeg("-f", "f32le", "-ar", "8000", "-ac", "1", "-i", "-", "-c:a", "pcm_f32le", source,
               data=struct.pack("<f", math.nan) * 8000)
        for kind, name in (("waveform-data-from-audio", "out.json"), ("sample-from-audio", "out.mp3")):
            with self.subTest(kind=kind):
                existing = self.put(name, b"keep")
                self.reject(kind, source, existing, "preview-failed", "Invalid audio sample", overwrite=True)
                self.assertEqual(existing.read_bytes(), b"keep")


class AudioSamples(PreviewCase):
    def test_every_advertised_bitrate_is_encoded_without_rounding_or_padding_playback(self):
        source = wav(self.root / "quiet.wav", bytes(8000 * 4), channels=2)
        bitrates = [8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160, 192, 224, 256, 320]
        for bitrate in bitrates:
            with self.subTest(bitrate=bitrate):
                out = self.preview("sample-from-audio", source, f"{bitrate}.mp3", bitrate=bitrate)

                streams = json.loads(subprocess.check_output([
                    "ffprobe", "-v", "error", "-show_entries", "stream=codec_name,sample_rate,channels,bit_rate",
                    "-of", "json", out,
                ], timeout=30))["streams"]
                self.assertEqual(len(streams), 1)
                stream = streams[0]
                self.assertEqual(stream["codec_name"], "mp3")
                self.assertEqual(int(stream["bit_rate"]), bitrate * 1000)
                self.assertEqual(stream["channels"], 2)
                pcm = ffmpeg("-i", out, "-f", "s16le", "-")
                self.assertEqual(len(pcm), int(stream["sample_rate"]) * 2 * 2)

    def test_joined_excerpts_play_in_order_without_silence_or_intervening_audio(self):
        rate = 16000
        samples = array("h", (round(16000 * math.sin(2 * math.pi * hz * i / rate))
                              for hz in (100, 300, 500, 700, 900) for i in range(rate)))
        source = wav(self.root / "tones.wav", samples.tobytes(), rate=rate)

        out = self.preview("sample-from-audio", source, "joined.mp3", start_time=1, end_time=5, cut_count=2)

        decoded = array("h", ffmpeg("-i", out, "-f", "s16le", "-"))
        self.assertEqual(len(decoded), rate * 2)
        for i, frequency in enumerate((300, 700)):
            clip = decoded[i * rate:(i + 1) * rate]
            crossings = sum(a < 0 <= b for a, b in zip(clip, clip[1:]))
            self.assertAlmostEqual(crossings, frequency, delta=2)
            self.assertGreater(max(clip), 10000)

    def test_audio_end_and_cut_lengths_must_fit_the_available_track(self):
        source = wav(self.root / "short.wav", bytes(16000))

        for kind, output in (("waveform-data-from-audio", "out.json"), ("waveform-image-from-audio", "out.webp"),
                             ("sample-from-audio", "out.mp3")):
            with self.subTest(kind=kind):
                self.reject(kind, source, output, "invalid-range", "--end-time", end_time=1.001)
        self.reject("sample-from-audio", source, "out.mp3", "invalid-range", "--cut-count", cut_count=2)


class Artwork(PreviewCase):
    def with_covers(self, roles):
        source = wav(self.root / "quiet.wav", bytes(16000))
        back = self.put("red.png", png(128, 64, RED))
        front = self.put("blue.png", png(128, 64, BLUE))
        audio = self.root / "album.flac"
        ffmpeg("-i", source, "-i", back, "-i", front, "-map", "0:a", "-map", "1:v", "-map", "2:v",
               "-c:a", "flac", "-c:v", "copy", "-disposition:v", "attached_pic",
               "-metadata:s:v:0", "comment=" + roles[0], "-metadata:s:v:1", "comment=" + roles[1], audio)
        return audio

    def test_front_cover_is_preferred_even_when_it_is_not_the_first_attachment(self):
        audio = self.with_covers(("Cover (back)", "Cover (front)"))

        image = self.webp("artwork-from-audio", audio, "art.webp", (64, 32))

        self.assert_color(image, 32, 16, BLUE)
        self.reject("static-from-video", audio, "frame.webp", "unsupported-input", "video track")

    def test_missing_front_role_falls_back_to_the_first_attachment(self):
        audio = self.with_covers(("Cover (back)", "Other"))

        image = self.webp("artwork-from-audio", audio, "art.webp", (64, 64), fit="pad")

        self.assert_color(image, 32, 32, RED)
        self.assert_color(image, 32, 4, (24, 24, 24))

    def test_no_artwork_returns_null_without_creating_or_replacing_files(self):
        source = wav(self.root / "quiet.wav", bytes(16000))
        existing = self.put("existing.webp", b"keep")

        for path in (existing, self.root / "absent.webp"):
            with self.subTest(path=path):
                result = self.response(self.run_cli(*arguments("artwork-from-audio", source, path)))
                self.assertIsNone(result)
        self.assertEqual(existing.read_bytes(), b"keep")
        self.assertFalse((self.root / "absent.webp").exists())


if __name__ == "__main__":
    unittest.main()
