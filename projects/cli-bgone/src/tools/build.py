"""Build the single-file BGone CLI on an Apple silicon Mac."""
import argparse
from concurrent.futures import ThreadPoolExecutor
import hashlib
from pathlib import Path
import platform
import subprocess
import tempfile

from dependencies import ROOT, BUILD, MODELS, COREML, MANIFEST, runtime, check
from package_macos import package
from generate_contract import generate
import nlohmann_json

FLAGS = ["-std=c++20", "-arch", "arm64", "-mmacosx-version-min=14.0", "-O3",
         "-Wall", "-Wextra", "-Werror=unguarded-availability-new", "-fvisibility=hidden"]
FRAMEWORKS = ("Foundation CoreFoundation CoreImage ImageIO CoreGraphics Accelerate "
              "CoreML CoreVideo Metal MetalPerformanceShaders").split()


def compile_host(stage, files, library, includes, flags):
    def compile_file(path):
        obj = stage / (path.stem + ".o")
        arc = ["-fobjc-arc"] if path.suffix == ".mm" else []
        subprocess.run(["clang++", *FLAGS, *flags, *arc, "-I", ROOT / "src/core", "-isystem", nlohmann_json.get_include(),
                        "-I", stage, "-isystem", includes, "-c", path, "-o", obj], check=True)
        return obj

    with ThreadPoolExecutor(max_workers=4) as pool:
        objects = list(pool.map(compile_file, files))
    host = stage / "host"
    frameworks = [v for f in FRAMEWORKS for v in ("-framework", f)]
    subprocess.run(["clang++", *FLAGS, *objects, *library, "-lz", *frameworks,
                    "-Wl,-dead_strip,-headerpad,0x4000,-no_adhoc_codesign", "-o", host], check=True)
    for line in subprocess.check_output(["otool", "-L", host], text=True).splitlines()[1:]:
        if not line.strip().startswith(("/usr/lib/", "/System/Library/")):
            raise ValueError("Non-system dependency " + line)
    return host


def build(stage, offline, variant):
    resources = {name: check(path) for name, path in COREML.items()}
    resources["fba"] = check(MODELS / "fba.onnx")
    library, includes, resources["notices"] = runtime(stage, offline)
    with (stage / "payloads.inc").open("w") as manifest:
        for name, path in resources.items():
            digest = (hashlib.sha256(path.read_bytes()).digest() if name == "notices"
                      else bytes.fromhex(MANIFEST[path.name]["sha256"]))
            values = ", ".join(str(v) for v in digest)
            print(f'{{"{name}", {path.stat().st_size}, {{{values}}}}},', file=manifest)
    flags = []
    if variant:
        flags = ["-g", "-DBGONE_PROFILE"]
        if variant in ("cpu", "cpu-timing"):
            flags.append("-DBGONE_CPU_TEST")
        if not variant.endswith("-timing"):
            flags.append("-DBGONE_TRACE_OPERATORS")
    generate(stage)
    sources = [ROOT / "src/main.mm"] + sorted(p for p in (ROOT / "src/core").iterdir() if p.suffix in (".mm", ".cpp"))
    host = compile_host(stage, sources, [library], includes, flags)
    if variant:
        subprocess.run(["dsymutil", host, "-o", BUILD / f"bgone-{variant}.dSYM"], check=True)
    output = BUILD / f"bgone-{variant}" if variant else ROOT / "dist/bgone"
    output.parent.mkdir(exist_ok=True)
    if output.parent.is_symlink():
        raise ValueError("Expected a real output directory")
    binary = stage / "bgone"
    package(host, binary, resources)
    subprocess.run([binary, "--help"], stdout=subprocess.DEVNULL, check=True)
    binary.replace(output)
    print(f"Signed {output} ({output.stat().st_size:,} bytes)")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--offline", action="store_true")
    parser.add_argument("--profile", choices=["device", "device-timing", "cpu", "cpu-timing"],
                        help="Separate development build. The -timing variants omit ORT event traces.")
    args = parser.parse_args()
    if (platform.system(), platform.machine()) != ("Darwin", "arm64"):
        raise SystemExit("Build on Apple silicon macOS.")
    BUILD.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory(dir=BUILD) as temp:
        build(Path(temp), args.offline, args.profile)
