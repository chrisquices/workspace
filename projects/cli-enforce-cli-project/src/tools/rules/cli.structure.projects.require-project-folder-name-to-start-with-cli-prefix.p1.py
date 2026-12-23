# @description The project folder name must start with "cli-".


def check(root):
    if not root.name.startswith("cli-"):
        raise ValueError(f"Project name must start with cli-: {root.name}")
