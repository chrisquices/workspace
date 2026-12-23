"""Contact sheets, WebVTT cues and publication of related files as one set."""
import os
import unittest

from media import BLUE, CYAN, GREEN, RED, YELLOW, ffmpeg, video
from support import PreviewCase


class VideoSheets(PreviewCase):
    def test_contact_sheet_samples_both_endpoints_and_evenly_spaced_interior_frames(self):
        source = video(self.root / "movie.mov")

        sheet = self.webp("contact-sheet-from-video", source, "contact.webp", (128, 64))

        for x, y, color in ((32, 16, RED), (96, 16, GREEN), (32, 48, YELLOW), (96, 48, CYAN)):
            self.assert_color(sheet, x, y, color)

    def test_contact_sheet_shrinks_to_frame_count_and_leaves_unused_cells_transparent(self):
        source = video(self.root / "movie.mkv", colors=(RED, GREEN, BLUE))

        sheet = self.webp("contact-sheet-from-video", source, "contact.webp", (128, 64), tile_rows=8)

        self.assert_color(sheet, 32, 48, BLUE)
        self.assertEqual(sheet.pixel(96, 48)[3], 0)

    def test_timestamp_draws_light_text_on_a_dark_panel_in_the_first_frame(self):
        source = video(self.root / "movie.mov")
        tile = dict(tile_columns=1, tile_rows=1, tile_width=128, tile_height=64)

        plain = self.webp("contact-sheet-from-video", source, "plain.webp", (128, 64), **tile)
        marked = self.webp("contact-sheet-from-video", source, "time.webp", (128, 64),
                           include_timestamps=True, **tile)

        for image in (plain, marked):
            self.assert_color(image, 8, 8, RED)
        self.assert_color(plain, 100, 52, RED)
        panel = [marked.pixel(x, y)[:3] for y in range(38, 63) for x in range(64, 127)]
        self.assertTrue(any(min(rgb) > 210 for rgb in panel))
        self.assertTrue(any(max(rgb) < 100 for rgb in panel))

    def test_grid_that_exceeds_webp_dimensions_is_rejected_before_allocation(self):
        source = video(self.root / "movie.mov")
        for kind in ("contact-sheet-from-video", "sprite-sheet-from-video"):
            with self.subTest(kind=kind):
                self.reject(kind, source, "out.webp", "invalid-range", "--tile-width", tile_width=8192)
        self.reject("contact-sheet-from-video", source, "out.webp", "invalid-range", "--tile-height", tile_height=8192)
        self.assertFalse((self.root / "out.vtt").exists())

    def test_partial_single_sheet_escapes_the_basename_and_clips_the_last_cue(self):
        source = video(self.root / "movie.mov")
        files = ["sub/my #é%.webp", "sub/my #é%.vtt"]

        path = self.preview("sprite-sheet-from-video", source, files[0], outputs=files, sampling_interval=1.75)

        sheet = self.read_webp(path, (128, 64))
        self.assert_color(sheet, 32, 16, RED)
        self.assert_color(sheet, 96, 16, GREEN)
        self.assert_color(sheet, 32, 48, YELLOW)
        self.assertEqual(sheet.pixel(96, 48)[3], 0)
        self.assertEqual(path.with_suffix(".vtt").read_text(), """WEBVTT

00:00:00.000 --> 00:00:01.750
my%20%23%C3%A9%25.webp#xywh=0,0,64,32

00:00:01.750 --> 00:00:03.500
my%20%23%C3%A9%25.webp#xywh=64,0,64,32

00:00:03.500 --> 00:00:05.000
my%20%23%C3%A9%25.webp#xywh=0,32,64,32

""")

    def test_numbered_sheets_restart_coordinates_and_replace_their_index_together(self):
        source = video(self.root / "movie.mov")
        files = ["a.b.001.webp", "a.b.002.webp", "a.b.vtt"]
        for name in files:
            self.put(name, b"old")

        self.preview("sprite-sheet-from-video", source, "a.b.webp", outputs=files, overwrite=True)

        self.assertFalse((self.root / "a.b.webp").exists())
        first = self.read_webp(self.root / files[0], (128, 64))
        last = self.read_webp(self.root / files[1], (64, 32))
        self.assert_color(first, 96, 48, YELLOW)
        self.assert_color(last, 32, 16, CYAN)
        self.assertEqual((self.root / files[2]).read_text().split("\n\n"), [
            "WEBVTT",
            "00:00:00.000 --> 00:00:01.000\na.b.001.webp#xywh=0,0,64,32",
            "00:00:01.000 --> 00:00:02.000\na.b.001.webp#xywh=64,0,64,32",
            "00:00:02.000 --> 00:00:03.000\na.b.001.webp#xywh=0,32,64,32",
            "00:00:03.000 --> 00:00:04.000\na.b.001.webp#xywh=64,32,64,32",
            "00:00:04.000 --> 00:00:05.000\na.b.002.webp#xywh=0,0,64,32",
            "",
        ])

    def test_held_frames_get_one_cue_each_without_an_extra_sheet(self):
        source = video(self.root / "slow.mov", colors=(RED, BLUE), rate="1/2")

        out = self.preview("sprite-sheet-from-video", source, "slow.webp", tile_rows=1,
                           outputs=["slow.webp", "slow.vtt"])

        self.read_webp(out, (128, 32))
        self.assertEqual(out.with_suffix(".vtt").read_text().split("\n\n"), [
            "WEBVTT",
            "00:00:00.000 --> 00:00:02.000\nslow.webp#xywh=0,0,64,32",
            "00:00:02.000 --> 00:00:04.000\nslow.webp#xywh=64,0,64,32",
            "",
        ])

    def test_index_ends_with_the_video_track_even_when_audio_continues(self):
        video_track = video(self.root / "track.mov", colors=(RED, GREEN))
        source = self.root / "longer-audio.mkv"
        ffmpeg("-i", video_track, "-f", "lavfi", "-i", "sine=duration=4", "-c:v", "copy", "-c:a", "pcm_s16le", source)

        out = self.preview("sprite-sheet-from-video", source, "track.webp", outputs=["track.webp", "track.vtt"])

        self.assertEqual(out.with_suffix(".vtt").read_text().splitlines()[-3], "00:00:01.000 --> 00:00:02.000")
        self.reject("waveform-data-from-audio", source, "out.json", "unsupported-input", "contains video")

    def test_late_sheet_conflict_does_not_publish_earlier_sheets_or_the_index(self):
        source = video(self.root / "movie.mov")
        conflict = self.put("out.002.webp", b"keep")

        self.reject("sprite-sheet-from-video", source, "out.webp", "output-conflict", "out.002.webp")

        self.assertEqual(conflict.read_bytes(), b"keep")
        self.assertFalse((self.root / "out.001.webp").exists())
        self.assertFalse((self.root / "out.vtt").exists())

    def test_index_conflict_preserves_the_existing_file_and_blocks_all_sheets(self):
        source = video(self.root / "movie.mov")
        index = self.put("out.vtt", b"keep")

        self.reject("sprite-sheet-from-video", source, "out.webp", "output-conflict", "out.vtt")

        self.assertEqual(index.read_bytes(), b"keep")
        self.assertEqual(list(self.root.glob("*.webp")), [])

    def test_overwrite_rejects_hard_links_between_generated_files_before_publication(self):
        source = video(self.root / "movie.mov")
        first = self.put("out.001.webp", b"keep")
        index = self.root / "out.vtt"
        os.link(first, index)

        self.reject("sprite-sheet-from-video", source, "out.webp", "output-conflict", "same file", overwrite=True)

        self.assertEqual(index.read_bytes(), b"keep")
        self.assertTrue(first.samefile(index))
        self.assertFalse((self.root / "out.002.webp").exists())


if __name__ == "__main__":
    unittest.main()
