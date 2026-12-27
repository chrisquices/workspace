"""Build, sign and verify a standalone Apple silicon executable."""
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import os
import platform
import subprocess
import tempfile

from dependencies import BUILD, INPUTS, ORT, ROOT, SPEECH, WCPP, ZIP, dependencies, notices
from body import body_graphs
from ffmpeg import prepare_ffmpeg
from graphs import graphs
from generate_contract import generate
import nlohmann_json
from vision import metal_graph
from package_macos import package

SRC = ROOT / "src/core"
FLAGS = ["-arch", "arm64", "-mmacosx-version-min=14.0", "-O3", "-fvisibility=hidden",
         "-DMINIZ_NO_ZLIB_COMPATIBLE_NAMES", "-DMINIZ_NO_ARCHIVE_WRITING_APIS"]
FRAMEWORKS = ("Foundation AppKit CoreFoundation Accelerate CoreML CoreVideo Metal MetalKit "
              "MetalPerformanceShaders ImageIO CoreGraphics Vision PDFKit CoreMedia CoreImage").split()


def compile_host(media_headers, media_flags):
    obj = BUILD / "obj"
    obj.mkdir(exist_ok=True)
    generate(obj)
    sources = [ROOT/"src/main.mm"] + sorted(p for p in SRC.iterdir() if p.suffix in (".mm", ".cpp"))
    sources.extend(ZIP / f for f in ("miniz.c", "miniz_tinfl.c", "miniz_tdef.c", "miniz_zip.c"))
    headers = [SRC, obj, nlohmann_json.get_include(), INPUTS, ORT/"include", WCPP/"include", WCPP/"ggml/include", ZIP, media_headers]
    includes = [arg for p in headers for arg in ("-isystem", p)]
    sdk = subprocess.check_output(["xcrun", "--show-sdk-path"], text=True).strip()
    includes += ["-isystem", Path(sdk)/"usr/include/libxml2"]
    source_change = max(p.stat().st_mtime_ns for p in [*SRC.glob("*.hpp"), Path(__file__), ROOT/"src/models/checksums/inputs.json", ROOT/"contract.yaml", SRC/"../tools/generate_contract.py"])

    def compile_one(source):
        path = obj/(source.stem + ".o")
        if path.exists() and path.stat().st_mtime_ns > max(source.stat().st_mtime_ns, source_change):
            return path
        flags = ["clang"] if source.suffix == ".c" else ["clang++", "-std=c++20", "-Wall", "-Wextra"]
        if source.suffix == ".mm":
            flags.append("-fobjc-arc")
        subprocess.run([*flags, *FLAGS, *includes, "-c", source, "-o", path], check=True)
        return path

    with ThreadPoolExecutor(max_workers=4) as pool:
        objects = list(pool.map(compile_one, sources))
    host = BUILD / "host"
    libs = [ORT/"lib/libonnxruntime.a", SPEECH/"src/libwhisper.a", *sorted((SPEECH/"ggml").rglob("*.a"))]
    frameworks = [arg for framework in FRAMEWORKS for arg in ("-framework", framework)]
    subprocess.run(["clang++", *FLAGS, *objects, *libs, *media_flags, *frameworks, "-lxml2", "-lsqlite3",
                    "-Wl,-dead_strip,-headerpad,0x4000,-no_adhoc_codesign", "-o", host], check=True)
    for line in subprocess.check_output(["otool", "-L", host], text=True).splitlines()[1:]:
        if not line.strip().startswith(("/usr/lib/", "/System/Library/")):
            raise ValueError("Non-system dependency " + line)
    return host


def main():
    if (platform.system(), platform.machine()) != ("Darwin", "arm64"):
        raise SystemExit("Build on an Apple silicon Mac")
    os.chdir(ROOT)
    dependencies()
    headers, flags, media_notices = prepare_ffmpeg(BUILD)
    host = compile_host(headers, flags)
    resources = graphs(INPUTS, BUILD/"graphs")
    resources.update(metal_graph(BUILD/"graphs"))
    resources.update(body_graphs(INPUTS, BUILD/"graphs"))
    resources.update(shaders=SRC/"vision.metal", whisper=INPUTS/"small.en-q8.bin", notices=notices(media_notices))
    output = ROOT / "dist/greymatter"
    output.parent.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory(dir=BUILD) as tmp:
        binary = Path(tmp)/output.name
        package(host, binary, resources)
        if binary.stat().st_size > (1 << 32) - 1:
            raise ValueError("Signed binary exceeds 4,294,967,295 bytes")
        subprocess.run([binary, "--help"], stdout=subprocess.DEVNULL, check=True)
        binary.replace(output)
    print(f"{output} ({output.stat().st_size:,} signed bytes)")


if __name__ == "__main__":
    main()
