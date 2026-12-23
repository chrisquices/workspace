# @description The executable in dist may link directly only to macOS system libraries.

from pathlib import Path
import re
import subprocess

from helpers.locate_dist_executable import executable


SYSTEM_PATHS = ("/usr/lib/", "/System/Library/")


def check(root):
    binary = executable(root)
    if binary is None:
        return
    target = binary.relative_to(root)

    try:
        output = subprocess.check_output(
            ["/usr/bin/otool", "-arch", "all", "-L", binary], text=True, errors="replace"
        )
    except (OSError, subprocess.CalledProcessError) as error:
        raise RuntimeError(f"Cannot inspect {target} ({error}).")

    # Universal binaries have a separate header for each architecture.
    header = re.compile(re.escape(str(binary)) + r"(?: \(architecture ([^)]+)\))?:")
    section = None
    violations = []
    for line in output.splitlines():
        if not line:
            continue
        match = header.fullmatch(line)
        if match:
            section = match.group(1) or str(target)
            continue

        library, separator, _ = line[1:].rpartition(" (compatibility version ")
        if section is None or not line.startswith("\t") or not separator or not library:
            raise ValueError(f"Unexpected otool output for {target}: {line!r}")
        if not library.startswith(SYSTEM_PATHS) or ".." in Path(library).parts:
            violations.append(f"  {section}: {library}")

    if section is None:
        raise ValueError(f"No Mach-O header reported for {target}.")
    if violations:
        raise ValueError(
            f"{target} links directly to external libraries.\n\n"
            + "\n".join(violations)
            + "\n\nFix: Statically link or embed the dependencies and remove the external links."
        )

    return f"{target} links directly only to macOS system libraries"
