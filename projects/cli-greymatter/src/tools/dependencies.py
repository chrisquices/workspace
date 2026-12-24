"""Verified build inputs. Nothing here runs on the consumer's machine."""
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from zipfile import ZipFile
from cmake import CMAKE_BIN_DIR
import hashlib
import json
import subprocess
import tempfile

ROOT = Path(__file__).resolve().parents[2]
BUILD = Path.home() / "Library/Caches/cli-greymatter"
INPUTS = BUILD / "inputs"
ORT = BUILD / "onnxruntime"
CMAKE = Path(CMAKE_BIN_DIR) / "cmake"
SPEECH = BUILD / "speech-cmake-3.31.6"
WCPP = BUILD / "whisper.cpp-1.8.3"
ZIP = BUILD / "miniz-3.1.0"
MANIFEST = ROOT / "src/models/checksums/inputs.json"


def digest(path):
    with path.open("rb") as f:
        return hashlib.file_digest(f, "sha256").hexdigest()


def fetch(entry):
    name, (url, expected) = entry
    dest = INPUTS / name
    if dest.is_file() and digest(dest) == expected:
        return
    print("Fetching", name, flush=True)
    with tempfile.TemporaryDirectory(dir=BUILD) as tmp:
        partial = Path(tmp) / name
        subprocess.run(["curl", "--proto", "=https", "--proto-redir", "=https",
                        "--connect-timeout", "20", "--max-time", "1800", "--retry", "3",
                        "-fsSL", "-o", partial, url], check=True)
        if digest(partial) != expected:
            raise ValueError(f"Checksum mismatch for {name}")
        partial.replace(dest)


def unpack(archive, folder):
    if not folder.is_dir():
        with tempfile.TemporaryDirectory(dir=BUILD) as temp:
            subprocess.run(["tar", "-xf", INPUTS / archive, "-C", temp], check=True)
            (Path(temp) / folder.name).replace(folder)


def dependencies():
    INPUTS.mkdir(parents=True, exist_ok=True)
    with ThreadPoolExecutor(max_workers=3) as pool:
        list(pool.map(fetch, json.loads(MANIFEST.read_text()).items()))
    if not (ORT / "lib/libonnxruntime.a").is_file():
        subprocess.run(["tar", "-xzf", INPUTS / "runtime.tgz", "-C", BUILD,
                        "onnxruntime/lib/libonnxruntime.a"], check=True)
    (ORT / "include").mkdir(exist_ok=True)
    with ZipFile(INPUTS / "ort.zip") as z:
        (ORT / "notices").write_bytes(z.read("LICENSE") + b"\n" + z.read("ThirdPartyNotices.txt"))
        for item in z.namelist():
            if item.startswith("build/native/include/") and item.endswith(".h"):
                path = ORT / "include" / Path(item).name
                if not path.exists():
                    path.write_bytes(z.read(item))
    unpack("miniz.tar.gz", ZIP)
    (ZIP / "miniz_export.h").write_text("#define MINIZ_EXPORT\n")
    unpack("whisper.tar.gz", WCPP)
    if not (SPEECH / "src/libwhisper.a").exists():
        subprocess.run([CMAKE, "-S", WCPP, "-B", SPEECH, "-DCMAKE_OSX_DEPLOYMENT_TARGET=14.0",
                        "-DCMAKE_OSX_ARCHITECTURES=arm64", "-DCMAKE_BUILD_TYPE=Release", "-DBUILD_SHARED_LIBS=OFF",
                        "-DWHISPER_BUILD_TESTS=OFF", "-DWHISPER_BUILD_EXAMPLES=OFF", "-DWHISPER_BUILD_SERVER=OFF",
                        "-DGGML_METAL=ON", "-DGGML_METAL_EMBED_LIBRARY=ON", "-DGGML_NATIVE=OFF",
                        "-DGGML_OPENMP=OFF", "-DGGML_CCACHE=OFF", "-DGGML_BLAS=ON",
                        "-DGGML_BLAS_VENDOR=Apple"], check=True)
        subprocess.run([CMAKE, "--build", SPEECH, "--target", "whisper", "-j4"], check=True)


def notices(media):
    items = [ROOT/"src/tools/NOTICE.txt", INPUTS/"LICENSE.PE", INPUTS/"clip.MIT", INPUTS/"e5.MIT",
             INPUTS/"whisper.MIT", WCPP/"LICENSE", ZIP/"LICENSE", INPUTS/"json.MIT", media, ORT/"notices"]
    result = BUILD/"notices"
    result.write_bytes(b"\n\n".join(p.read_bytes() for p in items))
    return result
