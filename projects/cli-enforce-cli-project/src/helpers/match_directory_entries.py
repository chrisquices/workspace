"""Match exact entry names without following symbolic links."""

from helpers.report_findings import Finding, Violations

from os import scandir


SRC_FOLDERS = {"core", "helpers", "img", "models", "rules", "runtimes", "tools"}


def has_entry(parent, name, *, directory=False):
    with scandir(parent) as entries:
        for entry in entries:
            if entry.name == name:
                if directory:
                    return entry.is_dir(follow_symlinks=False)
                return entry.is_file(follow_symlinks=False)
    return False


def is_main_file(entry):
    stem, _, extension = entry.name.partition(".")
    return stem == "main" and extension.isalnum() and entry.is_file(follow_symlinks=False)


def check_src_folder(root, folder, allowed):
    src = root / "src"
    if not has_entry(root, "src", directory=True) or not has_entry(src, folder, directory=True):
        return

    with scandir(src / folder) as entries:
        unexpected = sorted(entry.name for entry in entries if not allowed(entry))

    if unexpected:
        raise Violations(Finding("Unexpected entry.", f"src/{folder}/{name}") for name in unexpected)


def ignores_dist(text):
    from pathspec import GitIgnoreSpec

    return GitIgnoreSpec.from_lines(text.splitlines()).match_file("dist/")
