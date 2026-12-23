"""Read Mach-O headers and load commands for each slice of a packaged CLI."""

from functools import cache
import re
import subprocess

from helpers.locate_dist_executable import executable


@cache
def _sections(root, option):
    binary = executable(root)
    if binary is None:
        return []
    target = binary.relative_to(root)

    try:
        output = subprocess.check_output(
            ["/usr/bin/otool", "-arch", "all", option, binary], text=True, errors="replace"
        )
    except (OSError, subprocess.CalledProcessError) as error:
        raise RuntimeError(f"Cannot inspect {target} ({error}).")

    header = re.compile(r"^" + re.escape(str(binary)) + r"(?: \(architecture [^)]+\))?:$", re.M)
    headers = list(header.finditer(output))
    if not headers:
        raise ValueError(f"No Mach-O header reported for {target}.")

    sections = []
    for index, match in enumerate(headers):
        label = match.group()[:-1]
        end = headers[index + 1].start() if index + 1 < len(headers) else len(output)
        sections.append((label, output[match.end():end]))
    return sections


def header_flags(root):
    for label, section in _sections(root, "-h"):
        lines = section.strip().splitlines()
        if len(lines) != 3 or lines[0] != "Mach header":
            raise ValueError(f"Cannot read Mach-O header for {label}.")
        columns, values = lines[1].split(), lines[2].split()
        if "flags" not in columns or len(columns) != len(values):
            raise ValueError(f"Cannot identify Mach-O header flags for {label}.")
        try:
            flags = int(values[columns.index("flags")], 0)
        except ValueError:
            raise ValueError(f"Invalid Mach-O header flags for {label}.")
        yield label, flags


def slices(root):
    for label, section in _sections(root, "-l"):
        blocks = re.split(r"^Load command [0-9]+\n", section, flags=re.M)
        if len(blocks) == 1 or blocks[0].strip():
            raise ValueError(f"Cannot read load commands for {label}.")
        commands = []
        for block in blocks[1:]:
            command = re.match(r"^[ \t]*cmd[ \t]+(\S+)", block)
            if not command:
                raise ValueError(f"Malformed load command in {label}.")
            commands.append((command.group(1), block))
        yield label, commands
