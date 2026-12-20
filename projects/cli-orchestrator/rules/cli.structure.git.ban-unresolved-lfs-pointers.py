"""Reject Git LFS pointers left in the working tree after checkout."""

import re
import stat

from helpers.tracked import tracked_paths


POINTER = re.compile(
    rb"version https://(?:git-lfs|hawser)\.github\.com/spec/v1\r?\n"
    rb"(?:ext-[^\r\n]+\r?\n)*"
    rb"oid sha256:[0-9a-f]{64}\r?\nsize [0-9]+(?:\r?\n)?"
)


def check(root):
    findings = []
    for name in tracked_paths(root):
        path = root / name
        try:
            info = path.lstat()
            # LFS pointers are under 1 KiB. Never read full model files.
            if stat.S_ISREG(info.st_mode) and info.st_size < 1024:
                with path.open("rb") as file:
                    if POINTER.fullmatch(file.read(1024)):
                        findings.append(str(name))
        except FileNotFoundError:
            continue
        except OSError as error:
            raise ValueError(f"Cannot inspect {name} ({error}).")

    if findings:
        raise ValueError("\n".join(findings) + "\n\nFix: Run git lfs pull before packaging.")
