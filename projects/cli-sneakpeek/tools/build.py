#!/usr/bin/env python3
"""Build SneakPeek from the contract header emitted on stdin by build-contract.py."""

from contextlib import contextmanager, suppress
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile

from media import MACOS_MIN, libraries

ROOT = Path(__file__).resolve().parents[1]


@contextmanager
def build_stage():
    build_dir = ROOT / ".build"
    while True:
        build_dir.mkdir(exist_ok=True)
        try:
            temporary = tempfile.TemporaryDirectory(dir=build_dir)
            break
        except FileNotFoundError:
            # Another build removed the empty directory between mkdir and mkdtemp.
            continue
    try:
        with temporary as directory:
            yield Path(directory)
    finally:
        with suppress(OSError):
            build_dir.rmdir()


def build():
    if sys.stdin.isatty() or len(sys.argv) != 1:
        raise SystemExit("Pipe the output of build-contract.py into python3 tools/build.py.")
    with build_stage() as stage:
        header = stage / "contract.hpp"
        with header.open("wb") as stream:
            shutil.copyfileobj(sys.stdin.buffer, stream)
        if not header.stat().st_size:
            raise SystemExit("The contract generator produced no header.")

        cache = Path.home() / "Library/Caches/cli-sneakpeek"
        prefix = libraries(cache)
        archives = ("avformat", "avcodec", "swscale", "swresample", "avutil", "dav1d", "webp", "sharpyuv")
        binary = stage / "sneakpeek"
        subprocess.run([
            "clang++", "-std=c++17", "-O2", "-arch", "arm64", "-mmacosx-version-min=" + MACOS_MIN,
            "-Wall", "-Wextra", "-Wpedantic", "-Werror", "-fobjc-arc", "-I", stage,
            "-isystem", prefix / "include", "src/main.mm", "src/static-preview.mm",
            "src/static-from-image.mm", "src/video.mm", "src/static-from-video.mm",
            *(prefix / "lib" / f"lib{name}.a" for name in archives),
            "-lm", "-lz", "-lbz2",
            "-framework", "Foundation", "-framework", "CoreGraphics", "-framework", "ImageIO",
            "-framework", "JavaScriptCore", "-framework", "CoreVideo", "-framework", "CoreMedia",
            "-Wl,-fatal_warnings,-dead_strip,-dead_strip_dylibs", "-Wl,-sectcreate,__TEXT,__webp_license,NOTICE.txt",
            "-Wl,-sectcreate,__TEXT,__media_license", "-Xlinker", prefix / "notices", "-o", binary,
        ], cwd=ROOT, check=True)
        subprocess.run(["codesign", "--force", "--sign", "-", "--timestamp=none", binary], check=True)
        subprocess.run(["codesign", "--verify", "--strict", binary], check=True)
        output = ROOT / "dist" / binary.name
        output.parent.mkdir(exist_ok=True)
        binary.replace(output)
        print(f"{output} ({output.stat().st_size:,} bytes)")


if __name__ == "__main__":
    os.umask(0o077)
    try:
        build()
    except (OSError, ValueError, subprocess.CalledProcessError) as error:
        sys.exit(f"Build failed: {error}")
