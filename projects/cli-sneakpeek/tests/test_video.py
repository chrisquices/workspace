"""Frame selection and animated excerpts from small, color-coded video tracks."""
import unittest

from media import BLUE, CYAN, GREEN, RED, YELLOW, animation, ffmpeg, video
from support import PreviewCase


class Video(PreviewCase):
    def test_static_capture_uses_the_visible_frame_up_to_the_exclusive_end(self):
        source = video(self.root / "movie.mov")
        for timestamp, color in ((0, RED), (0.999, RED), (1, GREEN), (2.75, BLUE), (4.999, CYAN)):
            with self.subTest(timestamp=timestamp):
                image = self.webp("static-from-video", source, f"{timestamp}.webp", (64, 32), timestamp=timestamp)
                self.assert_color(image, 32, 16, color)
        self.reject("static-from-video", source, "out.webp", "invalid-range", "--timestamp", timestamp=5)

    def test_display_rotation_and_non_square_pixels_determine_auto_size(self):
        source = video(self.root / "original.mov")
        rotated = self.root / "rotated.mov"
        ffmpeg("-display_rotation:v:0", "90", "-i", source, "-c", "copy", rotated)
        wide = video(self.root / "wide.mov", filters="setsar=2")

        self.webp("static-from-video", rotated, "portrait.webp", (64, 128), width="auto", height="auto")
        self.webp("static-from-video", wide, "wide.webp", (128, 32), width="auto", height="auto")
        self.webp("static-from-video", rotated, "scaled.webp", (30, 60), width=30, height="auto")

    def test_each_video_operation_uses_its_own_auto_edge_limit(self):
        source = video(self.root / "large.mov", colors=(GREEN, RED), size=(800, 400))
        auto = dict(width="auto", height="auto")
        tiles = dict(tile_width="auto", tile_height="auto")

        self.webp("static-from-video", source, "static.webp", (720, 360), **auto)
        self.preview("animated-from-video", source, "animated.webp", (640, 320), **auto)
        self.webp("contact-sheet-from-video", source, "contact.webp", (720, 180), **tiles)
        sheet = self.preview("sprite-sheet-from-video", source, "sprite.webp",
                             outputs=["sprite.webp", "sprite.vtt"], **tiles)

        self.read_webp(sheet, (720, 180))
        self.assertIn("sprite.webp#xywh=360,0,360,180", (self.root / "sprite.vtt").read_text())

    def test_separated_cuts_repeat_visible_frames_without_accumulating_timing_error(self):
        source = video(self.root / "movie.mov")

        out = self.preview("animated-from-video", source, "cuts.webp", (64, 32),
                           start_time=1, end_time=5, cut_count=2, frames_per_second=3)

        delays, frames = animation(out, (64, 32))
        self.assertEqual(delays, [333, 334, 333, 333, 334, 333])
        for frame, color in zip(frames, [GREEN] * 3 + [YELLOW] * 3):
            self.assert_color(frame, 32, 16, color)

    def test_contiguous_cuts_include_each_frame_once_and_respect_the_end(self):
        source = video(self.root / "movie.mov")

        out = self.preview("animated-from-video", source, "cuts.webp", (64, 32),
                           end_time=4, cut_count=2, cut_duration=2, frames_per_second=1)

        delays, frames = animation(out, (64, 32))
        self.assertEqual(delays, [1000] * 4)
        for frame, color in zip(frames, (RED, GREEN, BLUE, YELLOW)):
            self.assert_color(frame, 32, 16, color)

    def test_single_sample_stays_animated_and_ignores_preroll_before_cut_start(self):
        source = video(self.root / "movie.mov")

        out = self.preview("animated-from-video", source, "hold.webp", (64, 32),
                           start_time=0.25, end_time=1.25, frames_per_second=1)

        delays, frames = animation(out, (64, 32))
        self.assertEqual(delays, [500, 500])
        for frame in frames:
            self.assert_color(frame, 32, 16, GREEN)

    def test_last_frame_holds_only_the_fraction_remaining_in_the_cut(self):
        source = video(self.root / "movie.mov")

        out = self.preview("animated-from-video", source, "fraction.webp", (64, 32),
                           end_time=1.5, cut_duration=1.5, frames_per_second=3)

        delays, frames = animation(out, (64, 32))
        self.assertEqual(delays, [333, 334, 333, 333, 167])
        self.assert_color(frames[-1], 32, 16, GREEN)

    def test_rejects_overlapping_cuts_and_ranges_beyond_the_video(self):
        source = video(self.root / "movie.mov")

        self.reject("animated-from-video", source, "out.webp", "invalid-range", "--cut-count",
                    end_time=4, cut_count=3, cut_duration=1.5)
        self.reject("animated-from-video", source, "out.webp", "invalid-range", "--end-time", end_time=5.001)


if __name__ == "__main__":
    unittest.main()
