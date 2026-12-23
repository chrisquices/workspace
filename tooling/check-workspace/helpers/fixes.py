"""Mechanical repairs for workspace rules. Leave ambiguous matches for validation."""

import os
import re
import stat
from tempfile import NamedTemporaryFile

from helpers.paths import is_file, is_folder


def create_tool_folder(path):
    parent = path.parent
    if not is_folder(parent) or any(p.name.casefold() == path.name.casefold() for p in parent.iterdir()):
        return False
    path.mkdir()
    try:
        (path / ".gitkeep").touch(exist_ok=False)
    except OSError:
        # Undo only our empty directory if the placeholder could not be created.
        path.rmdir()
        raise
    return True


def _no_follow(path, flags):
    return os.open(path, flags | os.O_NOFOLLOW)


def make_executable(path):
    if not is_file(path):
        return False
    with open(path, "rb", opener=_no_follow) as runner:
        info = os.fstat(runner.fileno())
        if info.st_nlink != 1 or info.st_mode & stat.S_IXUSR:
            return False
        os.fchmod(runner.fileno(), stat.S_IMODE(info.st_mode) | stat.S_IXUSR)
    return True


def edit_lines(path, edit):
    """Preserve unchanged bytes, line endings and permissions. Never truncate the source."""
    if not is_file(path):
        return False
    with open(path, "rb", opener=_no_follow) as source:
        info = os.fstat(source.fileno())
        if info.st_nlink != 1:
            return False
        original = source.read()
    lines = original.decode("utf-8").splitlines(keepends=True)
    edit(lines)
    updated = "".join(lines).encode("utf-8")
    if updated == original:
        return False
    temp = NamedTemporaryFile(dir=path.parent, delete=False)
    try:
        with temp:
            temp.write(updated)
            os.fchmod(temp.fileno(), stat.S_IMODE(info.st_mode))
        current = path.lstat()
        if not os.path.samestat(info, current) or info.st_ctime_ns != current.st_ctime_ns:
            raise OSError(f"{path} changed during the repair. Run the workspace check again.")
        os.replace(temp.name, path)
    finally:
        if os.path.exists(temp.name):
            os.unlink(temp.name)
    return True


def blank_at(lines, index):
    """Ensure a blank at a zero-based boundary without replacing adjacent text."""
    if not 0 < index <= len(lines):
        return
    previous = lines[index - 1]
    newline = re.search(r"\r\n?|\n", previous) or re.search(r"\r\n?|\n", "".join(lines))
    ending = newline.group() if newline else "\n"
    if not previous.endswith(("\r", "\n")):
        lines[index - 1] += ending
    if index < len(lines) and not lines[index].strip():
        existing = re.search(r"\r\n?|\n", lines[index])
        lines[index] = existing.group() if existing else ending
    else:
        lines.insert(index, ending)


def beside_heading(title, *, before=False, line_number=None):
    def edit(lines):
        matches = [i for i, line in enumerate(lines) if line.rstrip("\r\n") == title]
        if len(matches) != 1 or (line_number is not None and matches[0] + 1 != line_number):
            return
        index = matches[0] if before else matches[0] + 1
        if before:
            # The consecutive-blank-lines rule retains the first line in a run.
            while index and not lines[index - 1].strip():
                index -= 1
        blank_at(lines, index)

    return lambda path: edit_lines(path, edit)
