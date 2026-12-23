"""Pinned build inputs for the local Python interpreter."""

import hashlib
from pathlib import Path
import subprocess
import sys
import tarfile
import tempfile

from download import download

CACHE = Path.home() / "Library/Caches/cli-sneakpeek"
REQUIREMENTS = Path(__file__).with_name("requirements.txt")


def packages():
    key = hashlib.sha256(REQUIREMENTS.read_bytes()).hexdigest()[:16]
    target = CACHE / f"{sys.implementation.cache_tag}-{key}"
    if not target.is_dir():
        CACHE.mkdir(parents=True, exist_ok=True)
        with tempfile.TemporaryDirectory(dir=CACHE) as work:
            stage = Path(work) / "packages"
            subprocess.run([sys.executable, "-m", "pip", "install", "--disable-pip-version-check",
                            "--only-binary=:all:", "--no-deps", "--target", stage,
                            "-r", REQUIREMENTS], check=True)
            stage.rename(target)
    return target


def jsonata():
    archive = download(CACHE, "https://registry.npmjs.org/jsonata/-/jsonata-2.3.3.tgz",
                       "e345f9394932465ca6b13d41c7f6e890b9d680f4968aab8e4ae1b5c5fe5c6dd0")
    with tarfile.open(archive) as package:
        return tuple(package.extractfile("package/" + name).read().decode("utf-8")
                     for name in ("jsonata.min.js", "LICENSE"))
