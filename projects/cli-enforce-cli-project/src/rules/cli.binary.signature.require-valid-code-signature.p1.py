# @description The code signature of the dist executable must be valid for every architecture.

import subprocess

from helpers.locate_dist_executable import executable


def check(root):
    binary = executable(root)
    if binary is None:
        return
    target = binary.relative_to(root)

    try:
        result = subprocess.run(
            ["/usr/bin/codesign", "--verify", "--strict", "--all-architectures", binary],
            capture_output=True, text=True, errors="replace",
        )
    except OSError as error:
        raise RuntimeError(f"Cannot run codesign for {target} ({error}).")

    if result.returncode:
        reason = result.stderr.strip() or result.stdout.strip() or f"codesign exited with {result.returncode}"
        raise ValueError(
            f"{target} failed code signature verification.\n\n"
            f"Reason: {reason}\n\n"
            "Fix: Sign the executable after all resources are embedded."
        )

    return f"{target} has a valid signature on all architectures"
