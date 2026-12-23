"""Raster geometry, orientation, transparency and quality."""
import struct
import unittest

from media import BLUE, GREEN, RED, ffmpeg, png
from support import PreviewCase


class Images(PreviewCase):
    def test_fit_changes_crop_stretch_and_padding(self):
        source = self.put("stripes", png(128, 64, RED, GREEN, GREEN, BLUE))
        for fit, size, left, right in [
            ("contain", (48, 24), RED, BLUE),
            ("cover", (48, 48), GREEN, GREEN),
            ("fill", (48, 48), RED, BLUE),
            ("pad", (48, 48), RED, BLUE),
        ]:
            with self.subTest(fit=fit):
                image = self.webp("static-from-image", source, fit + ".webp", size,
                                  width=48, height=48, fit=fit)
                self.assert_color(image, 5, size[1] // 2, left)
                self.assert_color(image, 42, size[1] // 2, right)
                self.assert_color(image, 24, size[1] // 2, GREEN)
                edge = (24, 24, 24) if fit == "pad" else GREEN
                for y in (4, size[1] - 5):
                    self.assert_color(image, 24, y, edge)

    def test_numeric_dimensions_do_not_enlarge_raster_pixels(self):
        source = self.put("small.png", png(32, 16, BLUE))
        for fit, size in (("contain", (32, 16)), ("fill", (32, 16)), ("cover", (16, 16)), ("pad", (64, 64))):
            with self.subTest(fit=fit):
                image = self.webp("static-from-image", source, fit + ".webp", size, fit=fit)
                self.assert_color(image, size[0] // 2, size[1] // 2, BLUE)

    def test_auto_caps_the_longest_edge_rounds_half_pixels_and_never_upscales(self):
        cases = [
            ((1000, 250), "auto", "auto", (720, 180)),
            ((250, 1000), "auto", "auto", (180, 720)),
            ((120, 60), "auto", "auto", (120, 60)),
            ((120, 60), 35, "auto", (35, 18)),
            ((60, 120), "auto", 35, (18, 35)),
            ((120, 60), 300, "auto", (120, 60)),
            ((120, 60), "auto", 100, (120, 60)),
            ((1000, 1), 1, "auto", (1, 1)),
        ]
        for index, (original, width, height, expected) in enumerate(cases):
            with self.subTest(original=original, width=width, height=height):
                source = self.put("in.png", png(*original, BLUE))
                self.webp("static-from-image", source, f"{index}.webp", expected, width=width, height=height, fit="pad")

    def test_auto_rejects_an_inferred_dimension_beyond_webp_limits(self):
        source = self.put("panorama.png", png(16384, 1, BLUE))

        self.reject("static-from-image", source, "out.webp", "invalid-range", "16383", width="auto", height=1)

    def test_png_truncated_inside_image_data_cannot_create_or_replace_a_preview(self):
        image = png(64, 32, RED)
        # Keep the complete header and just the first byte of the IDAT payload.
        source = self.put("truncated.png", image[:image.index(b"IDAT") + 5])
        existing = self.put("existing.webp", b"keep")

        for output, overwrite in (("new.webp", False), (existing, True)):
            with self.subTest(overwrite=overwrite):
                self.reject("static-from-image", source, output, "preview-failed", "PNG", overwrite=overwrite)

        self.assertEqual(existing.read_bytes(), b"keep")

    def test_jpeg_orientation_precedes_automatic_sizing(self):
        jpeg = ffmpeg("-i", "-", "-c:v", "mjpeg", "-f", "image2pipe", "-", data=png(128, 64, RED, BLUE))
        # EXIF orientation 6 rotates the left stripe to the top.
        exif = b"Exif\0\0II*\0" + struct.pack("<IHHHII", 8, 1, 0x112, 3, 1, 6) + bytes(4)
        segment = b"\xff\xe1" + struct.pack(">H", len(exif) + 2) + exif
        source = self.put("sideways.jpg", jpeg[:2] + segment + jpeg[2:])

        image = self.webp("static-from-image", source, "out.webp", (32, 64), width="auto")

        self.assert_color(image, 16, 10, RED)
        self.assert_color(image, 16, 54, BLUE)

    def test_semitransparent_pixels_retain_straight_rgb_and_alpha(self):
        source = self.put("translucent.png", png(64, 32, (*RED, 128), (*GREEN, 0)))

        image = self.webp("static-from-image", source, "out.webp", (64, 32))

        self.assert_color(image, 16, 16, RED, alpha=128)
        self.assertEqual(image.pixel(48, 16)[3], 0)

    def test_encoding_quality_affects_the_file(self):
        source = self.put("colors.png", png(64, 32, RED, GREEN, BLUE, RED))

        low = self.preview("static-from-image", source, "low.webp", (64, 32), quality=1)
        high = self.preview("static-from-image", source, "high.webp", (64, 32), quality=100)

        self.assertNotEqual(low.read_bytes(), high.read_bytes())


if __name__ == "__main__":
    unittest.main()
