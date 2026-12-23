"""Check whether the root .gitignore excludes one directory."""

import subprocess


def require_ignored(root, directory):
    try:
        result = subprocess.run(
            ["git", "-C", root, "check-ignore", "--no-index", "--verbose", "-z", "--stdin"],
            input=directory.encode() + b"\0", stdout=subprocess.PIPE,
        )
    except OSError as error:
        raise ValueError(f"Cannot run Git ({error}).")

    if result.returncode not in (0, 1):
        raise ValueError("Git could not inspect the ignore rules.")

    # Verbose output identifies the source and includes negated patterns.
    if result.returncode == 0:
        source, _, pattern, _, _ = result.stdout.split(b"\0")
        if source == b".gitignore" or (source.endswith(b"/.gitignore") and not source.startswith(b"/")):
            if pattern.startswith(b"!"):
                raise ValueError(f"{directory} is explicitly included by .gitignore.")
            return f".gitignore excludes {directory}"

    raise ValueError(
        f"{directory} is not ignored by the repository.\n\n"
        f"Fix: Add {directory} to the root .gitignore after any conflicting patterns."
    )
