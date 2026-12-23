"""Invoke one option on the packaged executable without interactive input."""

from functools import cache
import os
from pathlib import Path
import re
import subprocess

from helpers.command import EXIT_CODES, GRAMMAR, executable_name
from helpers.tracked import tracked_paths


# Any rule may trigger the first launch of a multi-gigabyte executable.
TIMEOUT_SECONDS = 60
UNKNOWN_OPTION = "--invalid-cli-project-option"


def executable(root):
    target = Path("dist") / executable_name(root)
    binary = root / target
    if (binary.parent.is_symlink() or binary.is_symlink()
            or not binary.is_file() or not os.access(binary, os.X_OK)):
        raise ValueError(f"{target} must be a regular executable file.")
    # A checkout must never supply the executable that the behavior rules launch.
    if target in tracked_paths(root, "dist/"):
        raise ValueError(f"Refusing to use Git-tracked {target}. Build the CLI locally.")

    return binary


@cache
def invoke(binary, option, *, cwd=None):
    try:
        result = subprocess.run(
            [binary, option], cwd=cwd, stdin=subprocess.DEVNULL, capture_output=True, timeout=TIMEOUT_SECONDS
        )
    except subprocess.TimeoutExpired:
        raise ValueError(f"{binary} {option} did not exit within {TIMEOUT_SECONDS} seconds.")
    except OSError as error:
        raise ValueError(f"Cannot run {binary} ({error}).")

    if result.returncode < 0:
        raise ValueError(f"{binary} {option} terminated by signal {-result.returncode}.")
    return result


def run(root, option):
    return invoke(executable(root), option)


def require_help(root, option):
    return check_help(option, run(root, option))


def check_help(option, result):
    expected = EXIT_CODES["success"]
    if result.returncode != expected:
        raise ValueError(f"{option} exited with {result.returncode}. Expected exit code {expected}.")
    if not result.stdout.strip() and not result.stderr.strip():
        raise ValueError(f"{option} produced no usage information.")
    return f"{option} produced output and exited successfully"


def load_contract(binary):
    from helpers.contract import Contract

    contract = Contract.from_root(binary.parent.parent)
    if binary.name != contract.executable:
        raise ValueError(f"Expected dist/{contract.executable}, got {binary.name}.")
    return contract


def check_discovery(binary, contract, switch, *, cwd=None):
    from helpers.discovery import discovery

    flag = GRAMMAR["prefix"] + switch
    result = invoke(binary, flag, cwd=cwd)
    if result.returncode != EXIT_CODES["success"] or result.stderr:
        raise ValueError(f"{flag} must succeed with empty stderr.")
    if result.stdout != discovery(contract, switch).encode():
        raise ValueError(f"{flag} differs from {contract.path.name}. Rebuild the executable.")


def help_entries(binary, heading):
    text = invoke(binary, "--help").stdout.decode(errors="replace")
    return section_entries(text, heading)


def section_entries(text, heading, *, preserve_layout=False):
    """Read entries under a standalone heading or after an inline label."""
    lines = iter(text.splitlines())
    entries = []
    for line in lines:
        title, colon, inline = line.strip().partition(":")
        if title.strip().casefold() == heading.casefold():
            indent = len(line) - len(line.lstrip())
            if colon and inline.strip():
                entries.append(inline.strip())
            break
    else:
        raise ValueError(f"--help is missing the {heading} section.")

    for line in lines:
        entry = line.strip()
        if not entry:
            if preserve_layout and entries:
                entries.append("")
            continue
        # Stop at the next section so examples cannot count as option declarations.
        if len(line) - len(line.lstrip()) <= indent:
            if re.match(r"^(?:[A-Za-z][\w -]*:|[A-Z][\w -]*$|(?i:usage|options|examples)$)", entry):
                break
        entries.append(line if preserve_layout else entry)
    if not entries:
        raise ValueError(f"--help must include a nonempty {heading} section.")
    return entries


def is_invocation(entry, binary):
    command = entry.removeprefix("$ ").split()[0]
    return Path(command).name == binary.name


# Match only declarations at the start of an option row, including aliases.
FLAG = re.compile(r"--?[a-zA-Z0-9][\w.-]*")
ALIAS = re.compile(r"(?:\s+(?:<[^>]+>|[A-Z][A-Z0-9_-]*))?\s*[,|/:]\s*|\s+")


def option_flags(entries):
    for entry in entries:
        match = FLAG.match(entry)
        while match:
            yield match.group()
            separator = ALIAS.match(entry, match.end())
            if not separator:
                break
            match = FLAG.match(entry, separator.end())
