"""Discover direct project directories without following links."""


def is_directory(path):
    return not path.is_symlink() and path.is_dir()


def get_projects(root):
    directory = root / "projects"
    if not is_directory(directory):
        return []
    return sorted(path for path in directory.iterdir() if not path.name.startswith(".") and is_directory(path))
