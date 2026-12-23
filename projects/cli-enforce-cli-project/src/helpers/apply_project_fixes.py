"""Apply non-destructive project repairs before checking the resulting files."""

import os
from pathlib import Path
import stat
from tempfile import NamedTemporaryFile

from helpers.match_directory_entries import has_entry


def replace_text(path, transform):
    """Publish a complete edit only if the original file has not changed."""
    info = path.lstat()
    if not stat.S_ISREG(info.st_mode) or info.st_nlink != 1:
        return False
    original = path.read_bytes()
    text = original.decode("utf-8-sig")
    updated = transform(text)
    if text == updated:
        return False

    encoding = "utf-8-sig" if original.startswith(b"\xef\xbb\xbf") else "utf-8"
    with NamedTemporaryFile(dir=path.parent, delete=False) as stream:
        temporary = Path(stream.name)
        try:
            stream.write(updated.encode(encoding))
            stream.flush()
            os.fchmod(stream.fileno(), stat.S_IMODE(info.st_mode))
            current = path.lstat()
            if not os.path.samestat(info, current) or current.st_ctime_ns != info.st_ctime_ns:
                raise OSError(f"{path.name} changed during repair.")
            temporary.replace(path)
        finally:
            temporary.unlink(missing_ok=True)
    return True


def create_folders(root):
    parent = root
    for name in ("src", "img"):
        folder = parent / name
        if not has_entry(parent, name, directory=True):
            if folder.is_symlink() or folder.exists():
                return
            folder.mkdir()
        parent = folder


def update_ignore_file(root):
    from helpers.match_directory_entries import ignores_dist

    path = root / ".gitignore"
    if not path.is_symlink() and not path.exists():
        with path.open("x", encoding="utf-8") as stream:
            stream.write("/dist/\n")
        return

    def append_dist(text):
        if ignores_dist(text):
            return text
        newline = "\r\n" if "\r\n" in text else "\n"
        separator = "" if not text or text.endswith("\n") else newline
        return text + separator + "/dist/" + newline

    if has_entry(root, path.name):
        replace_text(path, append_dist)


def format_contract(root):
    from helpers.validate_cli_contract import parse_yaml, read_yaml, read_contract, load_yaml, Contract

    path = root / "contract.yaml"
    if not has_entry(root, path.name):
        return

    def format_sections(text):
        try:
            document, tree, lines = parse_yaml(path, text)
        except ValueError:
            return text
        if not isinstance(document, dict) or set(document) != {"metadata", "options"} or tree.flow_style:
            return text
        sections = {key.value: key.start_mark.line for key, _ in tree.value}
        if set(sections) != {"metadata", "options"}:
            return text
        first = min(sections.values())
        if any(line.strip() for line in lines[:first]) or any(line.lstrip().startswith("#") for line in lines):
            return text
        if any(lines[index].rstrip() != name + ":" for name, index in sections.items()):
            return text

        # Preserve original line endings and leave mixed or unusual separators untouched.
        newline = "\r\n" if "\r\n" in text else "\n"
        ending = newline if text.endswith(newline) else ""
        if newline.join(lines) + ending != text:
            return text
        metadata = sections["metadata"]
        options = sections["options"]
        fields = lines[metadata + 1:options if options > metadata else None]
        while fields and not fields[-1].strip():
            fields.pop()
        order = ("id", "title", "description")
        if len(fields) == len(order):
            by_name = {line.partition(":")[0].strip(): line for line in fields}
            if set(by_name) == set(order):
                fields = [by_name[name] for name in order]

        body = lines[options:metadata if metadata > options else None]
        if metadata > options:
            while body and not body[-1].strip():
                body.pop()
        updated = newline.join(["metadata:", *fields, "", *body]) + ending
        if text == updated:
            return text
        try:
            after, _, _ = parse_yaml(path, updated)
        except ValueError:
            return text
        return updated if after == document else text

    if replace_text(path, format_sections):
        read_yaml.cache_clear()
        read_contract.cache_clear()
        load_yaml.cache_clear()
        Contract.from_root.cache_clear()
