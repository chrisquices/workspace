"""Require a Mach-O executable with an arm64 slice after building."""

import subprocess

from helpers.run import executable


def check(root):
    binary = executable(root)
    target = binary.relative_to(root)

    try:
        result = subprocess.run(["lipo", binary, "-verify_arch", "arm64"], capture_output=True)
        if result.returncode:
            archs = subprocess.check_output(["lipo", "-archs", binary], text=True)
            raise ValueError(
                f"{target} does not support Apple silicon.\n\n"
                f"Required: arm64\nDetected: {archs.strip()}"
            )

        # lipo also accepts libraries and object files. Check the selected slice's file type.
        header = subprocess.check_output(["otool", "-arch", "arm64", "-hv", binary], text=True)
    except (OSError, subprocess.CalledProcessError) as error:
        raise ValueError(f"Cannot inspect {target} ({error}).")

    for line in header.splitlines():
        fields = line.split()
        if fields[:2] == ["MH_MAGIC_64", "ARM64"] and fields[4:5] == ["EXECUTE"]:
            return f"{target} supports arm64"
    raise ValueError(f"{target} is missing a valid arm64 Mach-O executable.")
