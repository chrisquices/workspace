"""Find literal paths in tracked and new, non-ignored source files."""

import subprocess


RUNTIME_SOURCES = (
    "src/",
    ":(exclude)src/models/", ":(exclude)src/binaries/", ":(exclude)src/img/",
    ":(exclude)src/images/", ":(exclude)*.md",
)

SOURCES = (
    *RUNTIME_SOURCES, "tools/", "Makefile", "GNUmakefile", "CMakeLists.txt", "cmake/",
    "build.*", "configure", "Package.swift", "Cargo.toml", "pyproject.toml",
    "package.json", "requirements.txt", "meson.build",
)


def check_paths(root, pattern, fix, *, exceptions=()):
    # Ignore binary data and report only the matched fragment of each line.
    try:
        result = subprocess.run(
            ["git", "-C", root, "grep", "--untracked", "--no-color", "-IHnoE", "-e", pattern, "--", *SOURCES],
            stdout=subprocess.PIPE, text=True, errors="replace",
        )
    except OSError as error:
        raise ValueError(f"Cannot run Git ({error}).")

    if result.returncode not in (0, 1):
        raise ValueError("Git could not scan the source files.")
    findings = [line for line in result.stdout.splitlines() if line.rpartition(":")[2] not in exceptions]
    if findings:
        raise ValueError("\n".join(findings) + f"\n\nFix: {fix}")
