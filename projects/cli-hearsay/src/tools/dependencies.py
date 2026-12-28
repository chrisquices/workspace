"""Fetch and verify the exact native runtime, headers and model inputs."""
import hashlib
import os
from pathlib import Path
import shutil
import subprocess
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[2]
BUILD = Path.home() / "Library/Caches/cli-hearsay"
DEPS = BUILD / "deps"
INPUTS = BUILD / "inputs"
MLX = DEPS / "mlx"
ORT = DEPS / "onnxruntime-osx-arm64-1.28.2"
SHERPA = DEPS / "sherpa-onnx-v2.0.4-osx-arm64-static-no-tts-lib"
LAME = DEPS / "lame-3.100"

REVISIONS = {
    "bge": "BAAI/bge-base-en-v1.5/resolve/a5beb1e3e68b9ab74eb54cfd186867f64f240e1a",
    "ranker": "Xenova/ms-marco-MiniLM-L-12-v2/resolve/42a4a787e30451cf9dbd09080c2a5b8dde332c1e",
    "qwen": "mlx-community/Qwen3-TTS-12Hz-0.6B-Base-bf16/resolve/1eccf1cb2519b5a4e8a95b5f0544f3303568164f",
    "whisper": "mlx-community/whisper-large-v3-turbo-asr-8bit/resolve/f0fca477e0a885ef4a61088d6cbbc8fc25e53268",
    "zipformer": "csukuangfj/sherpa-onnx-streaming-zipformer-en-2023-06-21/resolve/9a65b6ea94c311ca770c2bf895b30f456a22d703",
    "zipformer-bpe": "csukuangfj/sherpa-onnx-streaming-zipformer-en-2023-06-26/resolve/672fbf1b30579d6585301139bb363f42a0ad4a24",
}


def digest(path):
    h = hashlib.sha256()
    with path.open("rb") as f:
        for part in iter(lambda: f.read(4 << 20), b""):
            h.update(part)
    return h.hexdigest()


def download(url, dest, checksum):
    dest.parent.mkdir(parents=True, exist_ok=True)
    if dest.is_file() and digest(dest) == checksum:
        return
    print("Downloading", dest.relative_to(BUILD), flush=True)
    tmp = dest.with_name(dest.name + ".part")
    subprocess.run(["curl", "-fLsS", "--retry", "3", "--proto", "=https",
                    "--proto-redir", "=https", "-o", tmp, url], check=True)
    if digest(tmp) != checksum:
        raise ValueError(f"Incorrect SHA-256 for {dest}")
    tmp.replace(dest)


def models():
    for line in (ROOT / "src/models/checksums/models.sha256").read_text().splitlines():
        checksum, name = line.split()
        model, path = name.split("/", 1)
        url = f"https://huggingface.co/{REVISIONS[model]}/{path}"
        download(url, INPUTS / name, checksum)
    silero = INPUTS / "silero.onnx"
    license_file = INPUTS / "silero-license.txt"
    wheel = DEPS / "silero.whl"
    download("https://files.pythonhosted.org/packages/45/e4/5b8e7edbd7dd64c56a5f2b6794cef3479a9cf6953cd369386a94e5a45f21/silero_vad-6.3-py3-none-any.whl",
             wheel, "4ac390372ab796e13051684f3f61bb87e2ee49ed947626285f4d55a19e6a3b90")
    with ZipFile(wheel) as z:
        silero.write_bytes(z.read("silero_vad/data/silero_vad_16k_op15.onnx"))
        license_file.write_bytes(z.read(next(p for p in z.namelist() if p.endswith("/LICENSE"))))


def mp3_encoder():
    archive = DEPS / "lame.tar.gz"
    download("https://deb.debian.org/debian/pool/main/l/lame/lame_3.100.orig.tar.gz", archive,
             "ddfe36cab873794038ae2c1210557ad34857a4b6bdc515785d1da9e175b1da1e")
    if (LAME / "libmp3lame/.libs/libmp3lame.a").is_file():
        return
    subprocess.run(["tar", "-xzf", archive, "-C", DEPS], check=True)
    # libtool's macOS probe uses sysctl, which can be blocked in build sandboxes.
    env = dict(os.environ, CC="clang", CFLAGS="-O3 -arch arm64 -mmacosx-version-min=14.0",
               lt_cv_sys_max_cmd_len=str(os.sysconf("SC_ARG_MAX") * 3 // 4))
    subprocess.run(["./configure", "--build=aarch64-apple-darwin", "--disable-shared",
                    "--enable-static", "--disable-frontend", "--disable-decoder",
                    "--disable-gtktest", "--disable-dependency-tracking"],
                   cwd=LAME, env=env, check=True, stdout=subprocess.DEVNULL)
    subprocess.run(["make", "-C", "libmp3lame", "-j4"], cwd=LAME, env=env,
                   check=True, stdout=subprocess.DEVNULL)


def command_decoder():
    # Sherpa's static distribution includes ONNX Runtime. Link that same
    # copy for Silero and MiniLM, with the matching Microsoft headers.
    archive = DEPS / (SHERPA.name + ".tar.bz2")
    download(f"https://github.com/k2-fsa/sherpa-onnx/releases/download/v2.0.4/{archive.name}",
             archive, "c59422852f4af8d8efbc797785b9e0c0b09c973b2fc01020b375f33b08e71d2c")
    subprocess.run(["tar", "-xjf", archive, "-C", DEPS], check=True)
    download("https://raw.githubusercontent.com/k2-fsa/sherpa-onnx/v2.0.4/sherpa-onnx/c-api/c-api.h",
             SHERPA / "include/sherpa-onnx/c-api.h",
             "584fab7e0a2e5efc2655fcf181f5949bf2fb506fbec0994c042cdf57b3ed277b")
    headers = DEPS / (ORT.name + ".tgz")
    download(f"https://github.com/microsoft/onnxruntime/releases/download/v1.28.2/{headers.name}",
             headers, "c4fceacfc53765d0869dc9180c31ec91054d149017a99d1e80ffe28dc79596de")
    subprocess.run(["tar", "-xzf", headers, "-C", DEPS, f"{ORT.name}/include",
                    f"{ORT.name}/LICENSE", f"{ORT.name}/ThirdPartyNotices.txt"], check=True)


def dependencies():
    # Only the C++ headers, Metal shaders and native library are used from
    # this distribution. The product does not import or require Python.
    wheel = DEPS / "mlx.whl"
    download("https://files.pythonhosted.org/packages/82/9f/de0f97f5f59cef6335c5a22ce9f262da0f1743f70e7ab080286f5fb3bdee/mlx_metal-0.32.5-py3-none-macosx_14_0_arm64.whl",
             wheel, "c662c3543b9c5da2cbe121269cdf099d14447a48dac2d4d3e96965df3629c787")
    with ZipFile(wheel) as z:
        for path in z.namelist():
            if path.startswith("mlx/include/") or path in ("mlx/lib/libmlx.dylib", "mlx/lib/mlx.metallib"):
                z.extract(path, DEPS)
        (MLX / "LICENSE").write_bytes(z.read(next(p for p in z.namelist() if p.endswith("/LICENSE"))))

    command_decoder()
    models()
    mp3_encoder()
    with (BUILD / "notices").open("wb") as out:
        for section in (ROOT / "src/tools/NOTICE.txt", LAME / "COPYING", MLX / "LICENSE",
                        INPUTS / "silero-license.txt", ORT / "LICENSE", ORT / "ThirdPartyNotices.txt"):
            with section.open("rb") as f:
                shutil.copyfileobj(f, out)
            out.write(b"\n\n")
