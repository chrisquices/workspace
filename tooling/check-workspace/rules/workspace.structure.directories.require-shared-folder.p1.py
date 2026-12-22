from helpers.paths import Finding, has_folder


def check(shared):
    root = shared.parent
    if not has_folder(root, "shared"):
        yield Finding(root / "shared", "Restore the shared/ directory at the workspace root. "
                      "Keep the shared tooling, skills and documentation together under this exact name.")
