"""Validate the CLI contract and all documented commands."""

import os
from pathlib import Path


def documentation(root):
    for directory, folders, files in os.walk(root):
        folders[:] = [name for name in folders if not name.startswith(".")
                      and name not in {"build", "dist", "node_modules", "vendor"}]
        for name in files:
            path = Path(directory) / name
            if path.suffix.lower() in {".md", ".markdown", ".mdx"} and not path.is_symlink():
                yield path


def check(root):
    from helpers.contract import Contract, read_contract

    contract = Contract.from_root(root)
    count = len(contract.branches) - len(contract.grammar["switches"])
    explained = root / f"contract.explained{contract.path.suffix}"
    if explained.exists() or explained.is_symlink():
        if explained.is_symlink() or read_contract(explained)[0] != contract.document:
            raise ValueError(f"{explained.name} must match {contract.path.name}")

    documented = 0
    for path in documentation(root):
        try:
            documented += contract.check_text(path.read_text(encoding="utf-8-sig"))
        except ValueError as error:
            raise ValueError(f"{path.relative_to(root)}: {error}") from error
    return f"{contract.path.name}, {count} commands, {documented} examples in Markdown"
