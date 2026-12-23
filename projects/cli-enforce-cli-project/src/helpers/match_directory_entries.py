"""Match exact entry names without following symbolic links."""

from os import scandir


SRC_FOLDERS = {"helpers", "img", "models", "rules", "runtimes", "tools"}


def has_entry(parent, name, *, directory=False):
    with scandir(parent) as entries:
        for entry in entries:
            if entry.name == name:
                if directory:
                    return entry.is_dir(follow_symlinks=False)
                return entry.is_file(follow_symlinks=False)
    return False
