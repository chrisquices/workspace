#!/usr/bin/env python3
"""Build the standalone SneakPeek executable using the local contract."""

from contextlib import contextmanager, suppress
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile

sys.dont_write_bytecode = True

from generate_contract import Contract, VENDOR, header
from generate_readme import generate
from documents import document_flags
from media import MACOS_MIN, libraries

ROOT = Path(__file__).resolve().parents[2]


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
    if len(sys.argv) != 1:
        raise SystemExit("Usage: ./build.sh")
    with build_stage() as stage:
        contract = Contract()
        generated = stage / "contract.hpp"
        generated.write_text("\n".join(header(contract)) + "\n", encoding="utf-8")

        cache = Path.home() / "Library/Caches/cli-sneakpeek"
        prefix = libraries(cache)
        # The SDK ships libarchive but omits its public headers. Link the system library.
        headers = []
        if shutil.which("brew"):
            archive = subprocess.check_output(["brew", "--prefix", "libarchive"], text=True).strip()
            headers = ["-isystem", Path(archive) / "include"]
        archives = ("avformat", "avcodec", "swscale", "swresample", "avutil", "dav1d", "mp3lame",
                    "webpmux", "webp", "sharpyuv")
        binary = stage / "sneakpeek"
        subprocess.run([
            "clang++", "-std=c++17", "-O2", "-arch", "arm64", "-mmacosx-version-min=" + MACOS_MIN,
            "-Wall", "-Wextra", "-Wpedantic", "-Werror", "-fobjc-arc", "-I", stage,
            "-isystem", VENDOR / "nlohmann_json/include", "-isystem", prefix / "include", *headers, "src/main.mm",
            *sorted((ROOT / "src/core").glob("*.cpp")),
            *sorted((ROOT / "src/core").glob("*.mm")),
            *(prefix / "lib" / f"lib{name}.a" for name in archives),
            "-lm", "-lz", "-lbz2", "-larchive", "-lcmark-gfm", *document_flags(cache),
            "-framework", "Foundation", "-framework", "CoreGraphics", "-framework", "CoreText", "-framework", "ImageIO",
            "-framework", "JavaScriptCore", "-framework", "CoreVideo", "-framework", "CoreMedia",
            "-Wl,-fatal_warnings,-dead_strip,-dead_strip_dylibs",
            "-Wl,-sectcreate,__TEXT,__media_license", "-Xlinker", prefix / "notices", "-o", binary,
        ], cwd=ROOT, check=True)
        subprocess.run(["codesign", "--force", "--sign", "-", "--timestamp=none", binary], check=True)
        subprocess.run(["codesign", "--verify", "--strict", binary], check=True)
        output = ROOT / "dist" / binary.name
        output.parent.mkdir(exist_ok=True)
        generate(contract.document, ROOT)
        binary.replace(output)
        print(f"{output} ({output.stat().st_size:,} bytes)")


if __name__ == "__main__":
    os.umask(0o077)
    try:
        build()
    except (OSError, ValueError, subprocess.CalledProcessError) as error:
        sys.exit(f"Build failed: {error}")
