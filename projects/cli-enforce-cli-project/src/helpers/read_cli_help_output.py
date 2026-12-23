"""Read help only from an explicitly trusted local build."""

from functools import cache
from pathlib import Path
import re
import subprocess

from helpers.locate_dist_executable import executable


TIMEOUT_SECONDS = 60


def trusted_executable(root, trusted_binary):
    binary = executable(root)
    if binary is None:
        return None
    if trusted_binary is None or Path(trusted_binary).absolute() != binary.absolute():
        raise ValueError(f"Cannot run --help without a trusted local build at {binary}.")
    return binary.absolute()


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
