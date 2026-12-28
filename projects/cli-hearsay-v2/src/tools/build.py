"""Build a self-contained arm64 Mach-O with the checkpoints in signed LC_NOTE data."""
from concurrent.futures import ThreadPoolExecutor
import json
from pathlib import Path
import platform
import subprocess
import tempfile

from download_dependencies import BUILD, MLX, ROOT, SHERPA, dependencies
from package_executable import package
import sentencepiece
from generate_contract import generate

SRC = ROOT / "src"
MODELS = SRC / "models"
BGE = MODELS / "bge-base-en-v1.5-fp16"
ZIP = MODELS / "zipformer-streaming-en-2023-06-21-int8"

CXX = ["clang++", "-std=c++20", "-arch", "arm64", "-mmacosx-version-min=14.0",
       "-fobjc-arc", "-Wall", "-Wextra", "-O3", "-isystem", MLX / "include",
       "-isystem", SHERPA / "include"]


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

    sources = [SRC / "main.mm", *sorted((SRC / "core").rglob("*.mm"))]
    with ThreadPoolExecutor(max_workers=4) as pool:
        objects = list(pool.map(compile_one, sources))
    indexer = folder / "precompute"
    index_sources = [folder / name for name in ("definitions.o", "matching.o", "text_embeddings.o")]
    link(indexer, [compile_one(SRC / "tools/precompute_command_embeddings.mm"), *index_sources],
         ["-Wl,-dead_strip", "-L", MLX / "lib", "-lmlx", "-Wl,-rpath," + str(MLX / "lib")],
         ["Foundation"])
    context = subprocess.check_output([indexer, BGE / "model.bin", BGE / "vocab.txt",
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
    link(engine, [*objects, *decoder],
         ["-dynamiclib", "-L", MLX / "lib", "-lmlx", "-Wl,-rpath,@loader_path",
          "-Wl,-install_name,@rpath/engine.dylib", "-Wl,-dead_strip"],
         ["Foundation", "AVFoundation", "AVFAudio", "AudioToolbox", "CoreML",
          "Accelerate", "CoreFoundation", "CoreVideo", "Metal", "MetalPerformanceShaders",
          "AppKit", "ApplicationServices", "CoreAudio", "IOKit", "Carbon"])
    return host, engine, json.loads(context)


def prepare_hints(directory, context):
    tokenizer = sentencepiece.SentencePieceProcessor(model_file=str(ZIP / "bpe.model"))
    tokens = (ZIP / "tokens.txt").read_text().splitlines()
    for i in range(tokenizer.get_piece_size()):
        if tokens[i] != f"{tokenizer.id_to_piece(i)} {i}":
            raise ValueError("Zipformer model and tokenizer do not match")
    with (directory / "zip.hints").open("w") as hints:
        for phrase in context:
            pieces = tokenizer.encode(phrase.upper(), out_type=str)
            if not pieces or any(tokenizer.piece_to_id(p) == tokenizer.unk_id() for p in pieces):
                raise ValueError(f"Unsupported Zipformer hint: {phrase}")
            print(*pieces, file=hints)


def build():
    if platform.system() != "Darwin" or platform.machine() != "arm64":
        raise SystemExit("Build on Apple silicon with Xcode Command Line Tools installed.")
    print("Verifying downloads", flush=True)
    dependencies()
    output = ROOT / "dist/hearsay-v2"
    output.parent.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory(dir=BUILD) as tmp:
        folder = Path(tmp)
        print("Compiling native host and command engine", flush=True)
        host, engine, context = compile_sources(folder)
        print("Preparing models", flush=True)
        prepare_hints(folder, context)
        print("Packaging and signing", flush=True)
        result = folder / "hearsay-v2"
        package(host, result, {
            "engine.dylib": engine,
            "libmlx.dylib": MLX / "lib/libmlx.dylib",
            "mlx.metallib": MLX / "lib/mlx.metallib",
            "silero": MODELS / "silero-vad-v6-fp32/model.safetensors",
            "bge": BGE / "model.bin",
            "vocab": BGE / "vocab.txt",
            "phrases": folder / "phrases",
            "zip.encoder": ZIP / "encoder.onnx",
            "zip.decoder": ZIP / "decoder.onnx",
            "zip.joiner": ZIP / "joiner.onnx",
            "zip.tokens": ZIP / "tokens.txt",
            "zip.hints": folder / "zip.hints",
            "logo.svg": SRC / "img/logo.svg",
        })
        result.replace(output)
    print(f"{output} ({output.stat().st_size:,} bytes)")


if __name__ == "__main__":
    build()
