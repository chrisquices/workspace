"""Exercise the built, offline CLI with disposable files and no tools on its PATH."""
import json
import os
from pathlib import Path
import subprocess
import tempfile
import unittest

from media import decode_webp


CLI = Path(__file__).resolve().parents[1] / "dist/sneakpeek"
ERRORS = {
    "unknown-option": 2, "invalid-options": 2,
    "unreadable-input": 3, "unsupported-input": 3, "invalid-range": 3,
    "output-conflict": 4, "output-failed": 4,
    "helper-unavailable": 5, "preview-failed": 5, "cancelled": 130,
}

# Keep the CLI's option order explicit, independent of --describe.
IMAGE = dict(width=64, height=64, fit="contain", quality=95)
TILES = dict(tile_width=64, tile_height=32, fit="contain", quality=95, tile_rows=2, tile_columns=2)
TIMES = dict(start_time=0, end_time=1)
CUTS = dict(cut_count=1, cut_duration=1)
OPTIONS = {
    "static-from-image": IMAGE,
    "static-from-video": dict(**IMAGE, timestamp=0),
    "static-from-document": dict(**IMAGE, page_number=1),
    "animated-from-video": dict(**IMAGE, **TIMES, **CUTS, frames_per_second=2),
    "animated-from-document": dict(**IMAGE, page_number=1, page_count=2, page_duration=1),
    "contact-sheet-from-video": dict(**TILES, include_timestamps=False),
    "sprite-sheet-from-video": dict(**TILES, sampling_interval=1),
    "waveform-image-from-audio": dict(width=64, height=33, quality=95, **TIMES,
                                     waveform_color="#ffffff", background_color="#000000"),
    "waveform-data-from-audio": dict(**TIMES, waveform_points=4),
    "sample-from-audio": dict(**TIMES, bitrate=128, **CUTS),
    "artwork-from-audio": IMAGE,
}
FORMATS = dict.fromkeys(OPTIONS, "webp")
FORMATS.update({"waveform-data-from-audio": "json", "sample-from-audio": "mp3"})


def arguments(kind, source, output, overwrite=False, **options):
    defaults = OPTIONS[kind]
    unknown = options.keys() - defaults.keys()
    if unknown:
        raise ValueError(f"Unknown {kind} test options: {unknown}")
    values = dict(input=source, output=output, overwrite_output=overwrite, type=kind, **defaults)
    values.update(options)
    args = []
    for name, value in values.items():
        args.extend(["--" + name.replace("_", "-"), str(value).lower() if isinstance(value, bool) else str(value)])
    return args


class PreviewCase(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        self.work = self.root / "work"
        self.work.mkdir()
        self.env = dict(HOME=str(self.root), CFFIXED_USER_HOME=str(self.root), TMPDIR=str(self.work), PATH="")

    def tearDown(self):
        self.assertEqual(list(self.work.glob("sneakpeek.*")), [], "Document workspace left behind")
        self.assertEqual(list(self.root.rglob(".sneakpeek-*.tmp")), [], "Staged output left behind")

    def put(self, name, data):
        path = self.root / name
        path.write_bytes(data)
        return path

    def run_cli(self, *args):
        return subprocess.run([CLI, *args], cwd=self.root, env=self.env, stdin=subprocess.DEVNULL,
                              text=True, capture_output=True, timeout=150)

    def response(self, process, error=None, message=""):
        self.assertEqual(process.returncode, ERRORS[error] if error else 0, (process.stdout, process.stderr))
        self.assertEqual(process.stderr, "")
        self.assertTrue(process.stdout.endswith("\n"))
        self.assertEqual(process.stdout.count("\n"), 1, process.stdout)
        body = json.loads(process.stdout)
        self.assertEqual(body.keys(), {"result", "error"})
        if error:
            self.assertIsNone(body["result"])
            self.assertEqual(body["error"].keys(), {"id", "message"})
            self.assertEqual(body["error"]["id"], error, body)
            self.assertTrue(body["error"]["message"].strip())
            self.assertIn(message, body["error"]["message"])
        else:
            self.assertIsNone(body["error"])
        return body["result"]

    def reject(self, kind, source, output, error, message="", **options):
        path = self.root / output
        existed = os.path.lexists(path)
        process = self.run_cli(*arguments(kind, source, output, **options))
        self.response(process, error, message)
        self.assertEqual(os.path.lexists(path), existed)

    def preview(self, kind, source, output, size=None, *, outputs=None, **options):
        result = self.response(self.run_cli(*arguments(kind, source, output, **options)))
        files = [str(name) for name in (outputs or [output])]
        expected = dict(type=kind, input=str(source), format=FORMATS[kind], outputs=files)
        if size:
            expected.update(width=size[0], height=size[1])
        self.assertEqual(result, expected)
        for name in files:
            path = self.root / name
            self.assertTrue(path.is_file(), name)
            self.assertGreater(path.stat().st_size, 0)
            self.assertEqual(path.stat().st_mode & 0o077, 0)
        return self.root / output

    def webp(self, kind, source, output, size, **options):
        path = self.preview(kind, source, output, size, **options)
        return self.read_webp(path, size)

    def read_webp(self, path, size):
        image = decode_webp(path.read_bytes())
        self.assertEqual(image.size, size)
        return image

    def assert_color(self, image, x, y, rgb, alpha=255):
        pixel = image.pixel(x, y)
        self.assertEqual(pixel[3], alpha, (x, y, pixel))
        for actual, expected in zip(pixel, rgb):
            self.assertAlmostEqual(actual, expected, delta=12, msg=f"At ({x}, {y}): {pixel} vs {rgb}")
