"""File safety, concurrent writers and interruption of a staged output."""
from concurrent.futures import ThreadPoolExecutor
from contextlib import closing
import os
import select
import signal
import subprocess
import unittest

from media import BLUE, RED, png, wav
from support import CLI, FORMATS, PreviewCase, arguments


class Files(PreviewCase):
    def test_unreadable_non_regular_and_empty_inputs(self):
        directory = self.root / "folder"
        directory.mkdir()
        fifo = self.root / "pipe"
        os.mkfifo(fifo)
        for source in (self.root / "absent", directory, fifo):
            with self.subTest(source=source):
                self.reject("static-from-image", source, "out.webp", "unreadable-input", "regular file")
        self.reject("static-from-image", self.put("empty", b""), "out.webp", "unsupported-input", "empty")

    def test_unrecognized_bytes_are_rejected_by_every_preview_type(self):
        source = self.put("not-media", b"invalid\x00\xff")
        for kind, extension in FORMATS.items():
            with self.subTest(kind=kind):
                self.reject(kind, source, "out." + extension, "unsupported-input")
        self.assertFalse((self.root / "out.vtt").exists())

    def test_relative_unicode_paths_and_mixed_case_extension_create_parent_folders(self):
        content = png(64, 32, BLUE)
        source = self.put('foto "ñ".bin', content)
        output = "previews/日本語/one & two.WeBp"

        image = self.webp("static-from-image", source.name, output, (64, 32))

        self.assert_color(image, 32, 16, BLUE)
        self.assertEqual(source.read_bytes(), content)

    def test_overwrite_replaces_only_the_requested_directory_entry(self):
        source = self.put("in.png", png(64, 32, RED))
        existing = self.put("existing.webp", b"keep")
        link = self.root / "other"
        os.link(existing, link)

        self.reject("static-from-image", source, existing, "output-conflict", "already exists")
        self.assertEqual(existing.read_bytes(), b"keep")
        image = self.webp("static-from-image", source, existing, (64, 32), overwrite=True)

        self.assert_color(image, 32, 16, RED)
        self.assertEqual(link.read_bytes(), b"keep")

    def test_even_forced_overwrite_protects_the_input_and_its_hard_links(self):
        content = png(64, 32, BLUE)
        source = self.put("source.webp", content)
        link = self.root / "link.webp"
        os.link(source, link)

        for destination in (source, link):
            with self.subTest(destination=destination):
                self.reject("static-from-image", source, destination, "output-conflict", "source file", overwrite=True)
                self.assertTrue(source.samefile(link))
                self.assertEqual(source.read_bytes(), content)

    def test_non_regular_destinations_and_dangling_links_are_never_replaced(self):
        source = self.put("in.png", png(64, 32, BLUE))
        target = self.put("original", b"keep")
        (self.root / "link.webp").symlink_to(target)
        (self.root / "dangling.webp").symlink_to("missing")
        (self.root / "dir.webp").mkdir()
        os.mkfifo(self.root / "pipe.webp")

        for name in ("link.webp", "dangling.webp", "dir.webp", "pipe.webp"):
            with self.subTest(name=name):
                path = self.root / name
                inode = path.lstat().st_ino
                self.reject("static-from-image", source, name, "output-conflict", overwrite=True)
                self.assertEqual(path.lstat().st_ino, inode)
        self.assertEqual(target.read_bytes(), b"keep")
        self.assertFalse((self.root / "missing").exists())

    def test_blocked_output_parent_is_a_write_error(self):
        source = self.put("in.png", png(64, 32, RED))
        blocker = self.put("file", b"keep")

        self.reject("static-from-image", source, blocker / "out.webp", "output-failed")

        self.assertEqual(blocker.read_bytes(), b"keep")

    def test_concurrent_writers_cannot_clobber_a_winning_preview(self):
        colors = (RED, BLUE)
        commands = [arguments("static-from-image", self.put(f"{n}.png", png(256, 128, rgb)), "shared.webp")
                    for n, rgb in enumerate(colors)]

        with ThreadPoolExecutor(max_workers=2) as pool:
            runs = list(pool.map(lambda command: self.run_cli(*command), commands))

        self.assertCountEqual([run.returncode for run in runs], [0, 4])
        winner = next(i for i, run in enumerate(runs) if run.returncode == 0)
        self.response(runs[1 - winner], "output-conflict")
        self.assertEqual(self.response(runs[winner])["input"], commands[winner][1])
        image = self.read_webp(self.root / "shared.webp", (64, 32))
        self.assert_color(image, 32, 16, colors[winner])

    def test_interrupting_a_staged_waveform_leaves_the_previous_output_untouched(self):
        source = wav(self.root / "silent.wav", bytes(16000))
        folder = self.root / "destination"
        folder.mkdir()
        previous = self.put("destination/peaks.json", b"keep")
        args = arguments("waveform-data-from-audio", source, previous, overwrite=True, waveform_points=10000000)

        # Watch only this test's destination. Signal after staging begins,
        # independent of process startup time or polling intervals.
        for signum in (signal.SIGINT, signal.SIGTERM):
            with self.subTest(signal=signum), closing(select.kqueue()) as events:
                directory = os.open(folder, os.O_RDONLY)
                self.addCleanup(os.close, directory)
                event = select.kevent(directory, filter=select.KQ_FILTER_VNODE,
                                      flags=select.KQ_EV_ADD, fflags=select.KQ_NOTE_WRITE)
                events.control([event], 0)
                with subprocess.Popen([CLI, *args], cwd=self.root, env=self.env, stdin=subprocess.DEVNULL,
                                      stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True) as process:
                    try:
                        self.assertTrue(events.control(None, 1, 10), "No output was staged")
                        process.send_signal(signum)
                        stdout, stderr = process.communicate(timeout=10)
                    finally:
                        if process.poll() is None:
                            process.kill()
                self.response(subprocess.CompletedProcess(args, process.returncode, stdout, stderr), "cancelled")
                self.assertEqual(previous.read_bytes(), b"keep")
                self.assertEqual(list(folder.iterdir()), [previous])


if __name__ == "__main__":
    unittest.main()
