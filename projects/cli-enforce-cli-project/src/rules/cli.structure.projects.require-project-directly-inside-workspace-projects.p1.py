# @description The project folder must sit directly inside workspace/projects/.

from helpers.parse_cli_arguments import in_workspace


def check(root):
    if not in_workspace(root.resolve()):
        raise ValueError("Project must be directly inside workspace/projects/.")
