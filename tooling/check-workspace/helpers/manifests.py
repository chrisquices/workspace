"""Workspace manifest facts for independent JSON and command checks."""

from dataclasses import dataclass
from functools import lru_cache
import json
from pathlib import Path
import shlex
from typing import Optional, Tuple

from helpers.paths import Finding, folders, has_file


FILES = ("composer.json", "composer.lock", "package.json", "package-lock.json")
TOOL_PREFIXES = ("run", "build", "publish")
WORKSPACE_CHECKS = ("check:workspace", "check:cli-projects")


@dataclass(frozen=True)
class Manifest:
    path: Path
    data: object = None
    duplicates: Tuple[str, ...] = ()
    error: Optional[Finding] = None


@lru_cache(maxsize=None)
def read_manifest(path):
    duplicates = set()

    def object_pairs(pairs):
        result = {}
        for key, value in pairs:
            if key in result:
                duplicates.add(key)
            result[key] = value
        return result

    def invalid_number(token):
        raise ValueError(f"{token} is not a JSON number")

    try:
        data = json.loads(path.read_text(encoding="utf-8"), object_pairs_hook=object_pairs, parse_constant=invalid_number)
        return Manifest(path, data, tuple(sorted(duplicates)))
    except (OSError, ValueError) as error:
        issue = Finding(path, f"Restore readable UTF-8 JSON. The parser reported {error}.", getattr(error, "lineno", None))
        return Manifest(path, error=issue)


def manifests(workspace):
    for name in FILES:
        if has_file(workspace, name):
            yield read_manifest(workspace / name)


def manifest(workspace, name):
    if has_file(workspace, name):
        data = read_manifest(workspace / name).data
        if isinstance(data, dict):
            return data
    return None


def scripts(workspace):
    value = (manifest(workspace, "composer.json") or {}).get("scripts")
    return value if isinstance(value, dict) else None


def tool_command(folder_name):
    prefix, _, suffix = folder_name.partition("-")
    command = f"{prefix}:{suffix}"
    if command in WORKSPACE_CHECKS or (prefix in TOOL_PREFIXES and suffix):
        return command
    return None


def tools(workspace):
    return {name: folder for folder in folders(workspace / "tooling")
            if (name := tool_command(folder.name)) is not None}


def is_checker(name):
    return name in WORKSPACE_CHECKS or name.startswith("run:")


def checkers(workspace):
    return {name: folder for name, folder in tools(workspace).items() if is_checker(name)}


def all_steps(workspace):
    extra = (manifest(workspace, "composer.json") or {}).get("extra")
    commands = extra.get("check-all") if isinstance(extra, dict) else None
    if isinstance(commands, list):
        for index, command in enumerate(commands, 1):
            words = command.split() if isinstance(command, str) else []
            yield index, words[0] if words else "", words[1:]


def runner_path(command):
    """Recognize direct script paths and bash commands without evaluating the shell."""
    if isinstance(command, list) and len(command) == 2 and command[0] == "Composer\\Config::disableProcessTimeout":
        command = command[1]
    if not isinstance(command, str):
        return None
    try:
        words = shlex.split(command)
    except ValueError:
        return None
    if words and words[0] == "bash":
        words = words[1:]
    return Path(words[0]) if words else None
