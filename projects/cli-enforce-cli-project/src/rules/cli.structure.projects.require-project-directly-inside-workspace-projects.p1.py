# @description The project folder must sit directly inside workspace/projects/.

from pathlib import Path


PROJECTS = Path(__file__).resolve().parents[3]


def check(root):
    if root.resolve().parent != PROJECTS:
        raise ValueError(f"Project must be directly inside {PROJECTS}.")
