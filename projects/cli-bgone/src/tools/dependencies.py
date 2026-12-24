"""Acquire only manifest-pinned build inputs. Never extract archive paths."""
import hashlib
import json
from pathlib import Path, PurePosixPath
import shutil
import stat
import subprocess
import tarfile
import tempfile
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[2]
BUILD = Path.home() / "Library/Caches/cli-bgone"
DOWNLOADS = BUILD / "downloads"
MODELS = ROOT / "src/models/matting"
MANIFEST = json.loads((MODELS / "manifest.json").read_text())
COREML = {"mlprogram": BUILD / "coreml/model.mlmodel", "mlweights": BUILD / "coreml/weight.bin"}


def check(path, name=None):
    entry = MANIFEST[name or path.name]
    info = path.lstat()
    if not stat.S_ISREG(info.st_mode) or info.st_size != entry["bytes"]:
        raise ValueError(f"Expected a regular {entry['bytes']:,}-byte {path.name}")
    digest = hashlib.sha256()
    with path.open("rb") as stream:
        for block in iter(lambda: stream.read(4 << 20), b""):
            digest.update(block)
    if digest.hexdigest() != entry["sha256"]:
        raise ValueError(f"SHA-256 mismatch for {path.name}")
    return path


def fetch(name, offline=False):
    target = DOWNLOADS / name
    if not target.exists():
        if offline:
            raise FileNotFoundError(f"Offline build requires {target}")
        DOWNLOADS.mkdir(parents=True, exist_ok=True)
        entry = MANIFEST[name]
        with tempfile.TemporaryDirectory(dir=DOWNLOADS) as temp:
            path = Path(temp) / name
            subprocess.run(["curl", "-q", "--fail", "--location", "--proto", "=https",
                            "--retry", "3", "--max-filesize", str(entry["bytes"]),
                            "--output", path, entry["url"]], check=True)
            check(path).replace(target)
    return check(target)


def safe_member(name):
    if not name or name.startswith("/") or ".." in PurePosixPath(name).parts or "\\" in name:
        raise ValueError(f"Unsafe dependency archive entry: {name}")


def runtime(stage, offline):
    library = stage / "libonnxruntime.a"
    with tarfile.open(fetch("runtime.tgz", offline), "r:gz") as archive:
        members = archive.getmembers()
        for member in members:
            safe_member(member.name)
        if (len(members) != 1 or members[0].name != "onnxruntime/lib/libonnxruntime.a"
                or not members[0].isfile() or members[0].size != MANIFEST[library.name]["bytes"]):
            raise ValueError("Unexpected ONNX Runtime archive")
        with archive.extractfile(members[0]) as source, library.open("xb") as out:
            shutil.copyfileobj(source, out)
    check(library)
    symbols = subprocess.check_output(["nm", "-gU", library])
    if b"CoreMLExecutionProvider7Compile" not in symbols:
        raise ValueError("Missing ONNX Runtime Core ML provider")
    headers = stage / "include"
    headers.mkdir()
    notices = stage / "notices"
    with ZipFile(fetch("ort.zip", offline)) as package:
        for entry in package.infolist():
            safe_member(entry.filename)
            path = PurePosixPath(entry.filename)
            if path.parent == PurePosixPath("build/native/include") and path.suffix == ".h":
                with (headers / path.name).open("xb") as out:
                    out.write(package.read(entry))
        notices.write_bytes((ROOT / "src/tools/NOTICE.txt").read_bytes() + b"\n" + package.read("LICENSE")
                            + b"\n" + package.read("ThirdPartyNotices.txt"))
    return library, headers, notices
