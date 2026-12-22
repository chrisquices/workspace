from pathlib import Path
import shutil

from helpers.paths import Finding, folders, is_folder


def fix(path):
    # Only the workspace's own .idea directory may be removed automatically.
    if path != Path(__file__).resolve().parents[3] / ".idea" or not is_folder(path) or path.is_mount():
        return False
    shutil.rmtree(path)
    return True


def check(workspace):
    for folder in folders(workspace):
        if folder.name not in {"projects", "docs", "skills", "tooling", ".git", ".github", "node_modules", "vendor"}:
            yield Finding(folder, "Unexpected folder at the workspace root.")
