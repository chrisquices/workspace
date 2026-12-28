"""Build a self-contained arm64 Mach-O with the checkpoints in signed LC_NOTE data."""
from concurrent.futures import ThreadPoolExecutor
import json
from pathlib import Path
import platform
import subprocess
import tempfile

from dependencies import BUILD, INPUTS, LAME, MLX, ORT, ROOT, SHERPA, dependencies
from package_macos import package
from weights import prepare, prepare_bge
from generate_contract import generate

SRC = ROOT / "src"
CXX = ["clang++", "-std=c++20", "-arch", "arm64", "-mmacosx-version-min=14.0",
       "-fobjc-arc", "-Wall", "-Wextra", "-O3", "-isystem", MLX / "include",
       "-isystem", ORT / "include", "-isystem", SHERPA / "include", "-isystem", LAME / "include"]


def link(target, inputs, flags, frameworks):
    args = [*CXX, *inputs, *flags, "-o", target]
    for name in frameworks:
        args.extend(["-framework", name])
    subprocess.run(args, check=True)
    libraries = subprocess.check_output(["otool", "-L", target], text=True).splitlines()[1:]
    for line in libraries:
        name = line.strip().split(" (", 1)[0]
        if name == "@rpath/engine.dylib" and target.name == "engine.dylib":
            continue
        if name == "@rpath/libmlx.dylib" and target.name in ("engine.dylib", "precompute"):
            continue
        if not name.startswith(("/usr/lib/", "/System/Library/")):
            raise ValueError(f"Unexpected runtime dependency {name}")


def compile_sources(folder):
    generate(folder)
    def compile_one(source):
        obj = folder / (source.stem + ".o")
        subprocess.run([*CXX, "-I", folder, "-I", SRC / "core", "-isystem", BUILD / "packages/nlohmann_json/include", "-c", source, "-o", obj], check=True)
        return obj

    sources = [SRC / "main.mm"] + sorted(p for p in (SRC / "core").iterdir() if p.suffix in (".cpp", ".mm"))
    with ThreadPoolExecutor(max_workers=4) as pool:
        objects = list(pool.map(compile_one, sources))
    indexer = folder / "precompute"
    ort = SHERPA / "lib/libonnxruntime.a"
    prepare_bge(INPUTS, folder / "bge")
    link(indexer, [compile_one(SRC / "tools/precompute.cpp"), folder / "commands.o",
                   folder / "semantic.o", ort], ["-Wl,-dead_strip", "-L", MLX / "lib", "-lmlx",
                                               "-Wl,-rpath," + str(MLX / "lib")],
         ["Foundation", "CoreML", "Accelerate", "CoreVideo", "CoreFoundation"])
    context = subprocess.check_output([indexer, folder / "bge", INPUTS / "bge/vocab.txt",
                                       folder / "phrases"], text=True)
    host = folder / "host"
    main = folder / "main.o"
    objects.remove(main)
    link(host, [main], ["-Wl,-sectcreate,__TEXT,__info_plist," + str(SRC / "tools/Info.plist"),
                       "-Wl,-dead_strip,-headerpad,0x4000,-no_adhoc_codesign"],
         ["Foundation", "AudioToolbox", "Metal"])
    engine = folder / "engine.dylib"
    decoder = [lib for lib in sorted((SHERPA / "lib").glob("*.a"))
               if lib.name not in ("libsherpa-onnx-cxx-api.a", "libsherpa-onnx-portaudio_static.a")]
    link(engine, [*objects, *decoder, LAME / "libmp3lame/.libs/libmp3lame.a"],
         ["-dynamiclib", "-L", MLX / "lib", "-lmlx", "-Wl,-rpath,@loader_path",
          "-Wl,-install_name,@rpath/engine.dylib", "-Wl,-dead_strip"],
         ["Foundation", "AVFoundation", "AVFAudio", "AudioToolbox", "CoreML",
          "Accelerate", "CoreFoundation", "CoreVideo", "Metal", "MetalPerformanceShaders",
          "AppKit", "ApplicationServices", "CoreAudio", "IOKit", "Carbon"])
    return host, engine, json.loads(context)


def build():
    if platform.system() != "Darwin" or platform.machine() != "arm64":
        raise SystemExit("Build on Apple silicon with Xcode Command Line Tools installed.")
    print("Verifying downloads", flush=True)
    dependencies()
    output = ROOT / "dist/hearsay"
    output.parent.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory(dir=BUILD) as tmp:
        folder = Path(tmp)
        print("Compiling native host and speech engine", flush=True)
        host, engine, context = compile_sources(folder)
        print("Preparing models", flush=True)
        prepare(INPUTS, folder, context)
        print("Packaging and signing", flush=True)
        result = folder / "hearsay"
        package(host, result, {
            "engine.dylib": engine,
            "libmlx.dylib": MLX / "lib/libmlx.dylib",
            "mlx.metallib": MLX / "lib/mlx.metallib",
            "index": folder / "index",
            "weights": folder / "weights",
            "silero": INPUTS / "silero.onnx",
            "bge": folder / "bge",
            "ranker": INPUTS / "ranker/onnx/model_int8.onnx",
            "vocab": INPUTS / "bge/vocab.txt",
            "phrases": folder / "phrases",
            "zip.encoder": INPUTS / "zipformer/encoder-epoch-99-avg-1.int8.onnx",
            "zip.decoder": INPUTS / "zipformer/decoder-epoch-99-avg-1.int8.onnx",
            "zip.joiner": INPUTS / "zipformer/joiner-epoch-99-avg-1.int8.onnx",
            "zip.tokens": INPUTS / "zipformer/tokens.txt",
            "zip.hints": folder / "zip.hints",
            "logo.svg": SRC / "img/logo.svg",
            "notices": BUILD / "notices",
        })
        result.replace(output)
    print(f"{output} ({output.stat().st_size:,} bytes)")


if __name__ == "__main__":
    build()
