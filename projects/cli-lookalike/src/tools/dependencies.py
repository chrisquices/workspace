"""Verified build inputs. Nothing here runs on the consumer's machine."""

from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from zipfile import ZipFile
import hashlib
import json
import subprocess
import tempfile

ROOT = Path(__file__).resolve().parents[2]
BUILD = Path.home() / "Library/Caches/cli-lookalike"
INPUTS = BUILD / "inputs"
ORT = BUILD / "onnxruntime"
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
        subprocess.run(
            [
                "curl",
                "--proto",
                "=https",
                "--proto-redir",
                "=https",
                "--connect-timeout",
                "20",
                "--max-time",
                "1800",
                "--retry",
                "3",
                "-fsSL",
                "-o",
                partial,
                url,
            ],
            check=True,
        )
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
        subprocess.run(
            [
                "tar",
                "-xzf",
                INPUTS / "runtime.tgz",
                "-C",
                BUILD,
                "onnxruntime/lib/libonnxruntime.a",
            ],
            check=True,
        )
    (ORT / "include").mkdir(exist_ok=True)
    with ZipFile(INPUTS / "ort.zip") as z:
        (ORT / "notices").write_bytes(
            z.read("LICENSE") + b"\n" + z.read("ThirdPartyNotices.txt")
        )
        for item in z.namelist():
            if item.startswith("build/native/include/") and item.endswith(".h"):
                path = ORT / "include" / Path(item).name
                if not path.exists():
                    path.write_bytes(z.read(item))
    unpack("miniz.tar.gz", ZIP)
    (ZIP / "miniz_export.h").write_text("#define MINIZ_EXPORT\n")
    unpack("blake3.tar.gz", BUILD / "BLAKE3-1.8.2")
