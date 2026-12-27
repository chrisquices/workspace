"""Build the offline Apple silicon executable and sign all embedded assets."""

from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import os
import platform
import subprocess as sp
import tempfile

from dependencies import BUILD, ROOT, INPUTS, ORT, ZIP, dependencies
from ffmpeg import prepare_ffmpeg
from package_macos import package
from vision import prepare_vision

from generate_contract import generate
import nlohmann_json

SRC = ROOT / "src/core"
B3 = BUILD / "BLAKE3-1.8.2/c"
FLAGS = [
    "-O3",
    "-arch",
    "arm64",
    "-mmacosx-version-min=14.0",
    "-fvisibility=hidden",
    "-DMINIZ_NO_ZLIB_COMPATIBLE_NAMES",
    "-DMINIZ_NO_ARCHIVE_WRITING_APIS",
]
FRAMEWORKS = "Foundation AppKit CoreFoundation ImageIO UniformTypeIdentifiers CoreGraphics Vision PDFKit CoreML Accelerate Metal CoreVideo CoreMedia CoreImage".split()


def host(media, vision, libraries):
    obj = BUILD / "obj"
    obj.mkdir(exist_ok=True)
    generate(obj)
    sources = [ROOT / "src/main.mm"] + sorted(p for p in SRC.iterdir() if p.suffix in {".cpp", ".mm"})
    sources.extend(
        ZIP / name
        for name in ["miniz.c", "miniz_zip.c", "miniz_tinfl.c", "miniz_tdef.c"]
    )
    sources.extend(
        B3 / name
        for name in [
            "blake3.c",
            "blake3_dispatch.c",
            "blake3_portable.c",
            "blake3_neon.c",
        ]
    )
    sdk = Path(sp.check_output(["xcrun", "--show-sdk-path"], text=True).strip())
    headers = [
        SRC, obj, nlohmann_json.get_include(),
        ORT / "include",
        ZIP,
        B3,
        media,
        vision,
        sdk / "usr/include/libxml2",
    ]
    includes = [arg for directory in headers for arg in ("-isystem", directory)]
    newest = max(
        p.stat().st_mtime_ns
        for p in [*SRC.glob("*.hpp"), Path(__file__), ROOT / "src/models/checksums/inputs.json", ROOT / "contract.yaml", ROOT / "src/tools/generate_contract.py"]
    )

    def compile_one(p):
        out = obj / (p.name + ".o")
        if out.exists() and out.stat().st_mtime_ns > max(newest, p.stat().st_mtime_ns):
            return out
        command = (
            ["clang"]
            if p.suffix == ".c"
            else [
                "clang++",
                "-std=c++20",
                "-Wall",
                "-Wextra",
                "-Wno-unqualified-std-cast-call",
            ]
        )
        if p.suffix == ".mm":
            command.append("-fobjc-arc")
        sp.run([*command, *FLAGS, *includes, "-c", p, "-o", out], check=True)
        return out

    with ThreadPoolExecutor(max_workers=4) as pool:
        objects = list(pool.map(compile_one, sources))
    binary = BUILD / "host"
    args = [s for f in FRAMEWORKS for s in ("-framework", f)]
    sp.run(
        [
            "clang++",
            *FLAGS,
            *objects,
            ORT / "lib/libonnxruntime.a",
            *libraries,
            *args,
            "-lxml2",
            "-Wl,-dead_strip,-headerpad,0x4000,-no_adhoc_codesign",
            "-o",
            binary,
        ],
        check=True,
    )
    for line in sp.check_output(["otool", "-L", binary], text=True).splitlines()[1:]:
        if not line.strip().startswith(("/usr/lib/", "/System/Library/")):
            raise ValueError("Non-system dependency " + line)
    return binary


def main():
    if (platform.system(), platform.machine()) != ("Darwin", "arm64"):
        raise SystemExit("Build on an Apple silicon Mac")
    os.chdir(ROOT)
    dependencies()
    media, flags, notices = prepare_ffmpeg(BUILD)
    vision, cv_libs, cv_license = prepare_vision()
    binary = host(media, vision, [*cv_libs, *flags])
    from graphs import graphs

    assets = graphs()
    docs = [
        ROOT / "src/tools/NOTICE.txt",
        INPUTS / "Apache-2.0",
        cv_license,
        INPUTS / "json.MIT",
        ZIP / "LICENSE",
        notices,
        ORT / "notices",
    ]
    assets["notices"] = BUILD / "notices"
    assets["notices"].write_bytes(b"\n\n".join(p.read_bytes() for p in docs))
    dest = ROOT / "dist/lookalike"
    dest.parent.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory(dir=BUILD) as tmp:
        output = Path(tmp) / dest.name
        package(binary, output, assets)
        if output.stat().st_size > (1 << 32) - 1:
            raise ValueError("Signed binary exceeds 4,294,967,295 bytes")
        sp.run([output, "--help"], stdout=sp.DEVNULL, check=True)
        output.replace(dest)
    print(f"{dest} ({dest.stat().st_size:,} signed bytes)")


if __name__ == "__main__":
    main()
