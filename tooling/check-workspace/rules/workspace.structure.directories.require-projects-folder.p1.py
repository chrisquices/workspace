from helpers.paths import Finding, has_folder


def check(shared):
    root = shared.parent
    if not has_folder(root, "projects"):
        yield Finding(root / "projects", "Restore the projects/ directory at the workspace root. "
                      "Use the exact lowercase name and a real directory so project discovery can find it.")
