"""Fetch and verify pinned build inputs before exposing them to the unpackers."""

import hashlib
from pathlib import Path
import subprocess
import tempfile


def verified(path, expected):
    digest = hashlib.sha256()
    with path.open("rb") as stream:
        for block in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(block)
    if digest.hexdigest() != expected:
        raise ValueError(f"Checksum mismatch for {path.name}")


def download(cache, url, expected):
    target = cache / url.rsplit("/", 1)[-1]
    if target.is_file():
        verified(target, expected)
        return target

    cache.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=cache) as directory:
        partial = Path(directory) / target.name
        subprocess.run(["curl", "--proto", "=https", "--proto-redir", "=https", "-fsSL",
                        "--retry", "3", "--max-time", "600", "-o", partial, url], check=True)
        verified(partial, expected)
        partial.replace(target)
    return target
