"""Export allowlisted committed blobs without copying private Git history."""

import argparse
import os
from pathlib import Path, PurePosixPath
import subprocess


ALLOWLIST = ".github/public-allowlist.txt"
DENIED_PARTS = {
    ".git", ".hg", ".svn", ".ssh", ".aws", ".gnupg",
    "node_modules", "vendor",
}
DENIED_NAMES = {"auth.json", ".npmrc", ".netrc", ".git-credentials", "id_rsa", "id_ed25519"}
DENIED_SUFFIXES = {".pem", ".key", ".p12", ".pfx", ".keystore"}


def git(*arguments):
    return subprocess.check_output(["git", *arguments])


def denied(path, allow_example=False):
    parts = PurePosixPath(path).parts
    if allow_example and parts[-1] == ".env.example":
        parts = parts[:-1]
    return any(
        part in DENIED_PARTS
        or part in DENIED_NAMES
        or part == ".env"
        or part.startswith(".env.")
        or PurePosixPath(part).suffix in DENIED_SUFFIXES
        for part in parts
    )


def export(commit, output):
    revision = git("rev-parse", "--verify", "--end-of-options", f"{commit}^{{commit}}").decode().strip()
    rules = []
    for line in git("show", f"{revision}:{ALLOWLIST}").decode().splitlines():
        line = line.strip()
        if not line or line.startswith("#"):
            continue
        path = line.removesuffix("/")
        if (
            not path
            or any(part in {"", ".", ".."} for part in path.split("/"))
            or any(character in path for character in "\\*?[]")
            or denied(path, allow_example=True)
        ):
            raise ValueError(f"Invalid or permanently excluded allowlist path: {line!r}")
        rules.append(path)
    if not rules:
        raise ValueError(f"Nothing is allowed. Add explicit paths to {ALLOWLIST} before publishing.")

    entries = []
    matched = set()
    for entry in git("ls-tree", "-r", "-z", "--full-tree", revision).split(b"\0"):
        if not entry:
            continue
        metadata, raw_path = entry.split(b"\t", 1)
        mode, kind, object_id = metadata.decode().split()
        path = os.fsdecode(raw_path)
        matches = {rule for rule in rules if path == rule or path.startswith(rule + "/")}
        if not matches:
            continue
        matched.update(matches)
        if denied(path, allow_example=path in rules):
            print(f"Excluded: {path!r}")
            continue
        if kind != "blob" or mode not in {"100644", "100755"}:
            raise ValueError(f"Symlinks and submodules cannot be published: {path!r}")
        entries.append((path, mode, object_id))

    missing = set(rules) - matched
    if missing:
        raise ValueError(f"Allowlisted paths have no committed files: {sorted(missing)!r}")
    if not entries:
        raise ValueError("No publishable files remain after exclusions; refusing to replace the public repository.")

    # Never copy into an existing checkout or reuse a previous export.
    output.mkdir(parents=True, exist_ok=False)
    for path, mode, object_id in entries:
        destination = output / path
        destination.parent.mkdir(parents=True, exist_ok=True)
        destination.write_bytes(git("cat-file", "blob", object_id))
        destination.chmod(0o755 if mode == "100755" else 0o644)
        print(f"Allowed: {path!r}")
    print(f"Exported {len(entries)} files; no source Git history was copied.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--commit", required=True)
    parser.add_argument("--output", required=True, type=Path)
    arguments = parser.parse_args()
    export(arguments.commit, arguments.output)

