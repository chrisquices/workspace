import os
from pathlib import Path
import stat
import subprocess

from helpers.markdown import file_exists
from helpers.paths import Finding, has_file, tool_subfolders


def redundant(workspace):
    if not (workspace / ".git").exists():
        return
    markers = {folder: folder / ".gitkeep" for folder in tool_subfolders(workspace)
               if has_file(folder, ".gitkeep")}
    if not markers:
        return
    # Ignored, untracked and locally deleted files cannot preserve a directory in a clone.
    result = subprocess.run(["git", "ls-files", "-z", "--", "tooling/"], cwd=workspace,
                            check=True, capture_output=True)
    for raw in result.stdout.split(b"\0"):
        if not raw:
            continue
        relative = Path(os.fsdecode(raw))
        tracked = workspace / relative
        for parent in tracked.parents:
            if parent in markers and markers[parent] != tracked and file_exists(workspace, relative):
                yield markers.pop(parent)


def check(workspace):
    for path in redundant(workspace):
        yield Finding(path, "Other tracked content already preserves this folder. Inspect the redundant .gitkeep "
                      "and preserve any content before removing it. Only empty files without additional hard links "
                      "are removed automatically.")


def fix(path):
    workspace = Path(__file__).resolve().parents[3]
    if path.name != ".gitkeep" or path not in redundant(workspace):
        return False
    info = path.lstat()
    if not stat.S_ISREG(info.st_mode) or info.st_nlink != 1 or info.st_size:
        return False
    path.unlink()
    return True
