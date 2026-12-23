"""Exercise the embedded PDF, browser and office renderers with local documents."""
import io
import unittest
import zipfile

from media import BLUE, GREEN, RED, animation
from support import PreviewCase


def pdf():
    """A square, a landscape and a portrait page, each painted a distinct color."""
    objects = [
        "<< /Type /Catalog /Pages 2 0 R >>",
        "<< /Type /Pages /Count 3 /Kids [3 0 R 5 0 R 7 0 R] >>",
    ]
    for width, height, color in ((80, 80, "1 0 0"), (120, 60, "0 1 0"), (60, 120, "0 0 1")):
        objects.append(f"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 {width} {height}] "
                       f"/Resources << >> /Contents {len(objects) + 2} 0 R >>")
        stream = f"{color} rg 0 0 {width} {height} re f\n"
        objects.append(f"<< /Length {len(stream)} >>\nstream\n{stream}endstream")
    document = "%PDF-1.4\n"
    offsets = []
    for number, obj in enumerate(objects, 1):
        offsets.append(len(document))
        document += f"{number} 0 obj\n{obj}\nendobj\n"
    start = len(document)
    size = len(objects) + 1
    document += f"xref\n0 {size}\n0000000000 65535 f \n"
    document += "".join(f"{offset:010d} 00000 n \n" for offset in offsets)
    document += f"trailer\n<< /Size {size} /Root 1 0 R >>\nstartxref\n{start}\n%%EOF\n"
    return document.encode("ascii")


class PDF(PreviewCase):
    def test_content_identifies_the_pdf_and_pages_are_numbered_from_one(self):
        source = self.put("misleading.png", pdf())

        image = self.webp("static-from-document", source, "page.webp", (240, 120),
                          page_number=2, width=240, height=240)

        self.assert_color(image, 120, 60, GREEN)
        self.reject("static-from-image", source, "image.webp", "unsupported-input", "image")

    def test_page_padding_is_opaque_and_centered(self):
        source = self.put("pages.pdf", pdf())

        image = self.webp("static-from-document", source, "portrait.webp", (64, 64), page_number=3, fit="pad")

        self.assert_color(image, 32, 32, BLUE)
        for x in (4, 60):
            self.assert_color(image, x, 32, (24, 24, 24))

    def test_mixed_page_sizes_share_a_transparent_canvas_with_consecutive_timing(self):
        source = self.put("pages.pdf", pdf())

        out = self.preview("animated-from-document", source, "pages.webp", (64, 64),
                           page_number=2, page_count=2, page_duration=1.25)

        delays, frames = animation(out, (64, 64))
        self.assertEqual(delays, [1250, 1250])
        self.assert_color(frames[0], 32, 32, GREEN)
        self.assert_color(frames[1], 32, 32, BLUE)
        self.assertEqual(frames[0].pixel(32, 4)[3], 0)
        self.assertEqual(frames[1].pixel(4, 32)[3], 0)

    def test_single_page_animation_preserves_an_odd_number_of_milliseconds(self):
        source = self.put("pages.pdf", pdf())

        out = self.preview("animated-from-document", source, "page.webp", (64, 64), page_count=1, page_duration=1.001)

        delays, frames = animation(out, (64, 64))
        self.assertEqual(delays, [500, 501])
        for frame in frames:
            self.assert_color(frame, 32, 32, RED)

    def test_page_ranges_and_frame_delay_must_fit_the_document_and_webp(self):
        source = self.put("pages.pdf", pdf())

        self.reject("static-from-document", source, "out.webp", "invalid-range", "--page-number", page_number=4)
        self.reject("animated-from-document", source, "out.webp", "invalid-range", "--page-count", page_number=3)
        self.reject("animated-from-document", source, "out.webp", "invalid-range", "duration", page_duration=16777.216)

    def test_malformed_pdf_binary_text_and_non_office_archives_are_rejected(self):
        archive = io.BytesIO()
        with zipfile.ZipFile(archive, "w") as package:
            package.writestr("notes.txt", "ordinary archive")
        for name, data in [
            ("broken.pdf", b"%PDF-1.4\ntruncated"),
            ("binary.txt", b"text\0binary"),
            ("invalid.txt", b"bad\xffencoding"),
            ("control.txt", b"bad\x01control"),
            ("empty.txt", b"\xef\xbb\xbf"),
            ("broken.zip", b"PK\x03\x04corrupt"),
            ("plain.docx", archive.getvalue()),
            ("unknown.doc", bytes.fromhex("d0cf11e0a1b11ae1") + b"unknown"),
        ]:
            with self.subTest(name=name):
                source = self.put(name, data)
                self.reject("static-from-document", source, "out.webp", "unsupported-input")


class PrintedDocuments(PreviewCase):
    def test_html_respects_css_page_size_and_background_but_disables_scripts(self):
        source = self.put("page.txt", b"""<!doctype html>
            <style>@page { size: 200px 100px; margin: 0 } body { background: red }</style>
            <body><script>document.body.style.background = "blue"</script></body>""")

        image = self.webp("static-from-document", source, "page.webp", (256, 128), width=256, height=256)

        self.assert_color(image, 128, 64, RED)

    def test_plain_utf16_and_markdown_print_visible_text_on_a4(self):
        for name, data in (("plain", ("Café <ABC> & sample text\n" * 10).encode("utf-16")),
                           ("markdown", b"\xef\xbb\xbf# Test title\n\n| A | B |\n|---|---|\n| 1 | 2 |\n")):
            with self.subTest(name=name):
                source = self.put(name, data)

                image = self.webp("static-from-document", source, name + ".webp", (362, 512), width=512, height=512)

                self.assertLess(min(image.rgba[::4]), 180)
                self.assert_color(image, 12, 12, (255, 255, 255))

    def test_embedded_office_renderer_prints_rtf_without_a_filename_hint(self):
        source = self.put("office", br"{\rtf1\ansi\paperw12240\paperh15840\fs72 An office document}")

        image = self.webp("static-from-document", source, "office.webp", (198, 256), width=256, height=256)

        self.assertLess(min(image.rgba[::4]), 100)
        self.assert_color(image, 12, 12, (255, 255, 255))


if __name__ == "__main__":
    unittest.main()
