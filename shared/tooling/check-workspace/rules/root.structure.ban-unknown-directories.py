"""Keep visible root directories limited to Workspace's top-level areas."""

ALLOWED = {"apps", "projects", "shared"}


def check(root):
    unknown = sorted(path.name for path in root.iterdir()
                     if not path.name.startswith(".") and path.name not in ALLOWED and path.is_dir())
    if unknown:
        raise ValueError(f"Unexpected root directories: {', '.join(unknown)}.")
