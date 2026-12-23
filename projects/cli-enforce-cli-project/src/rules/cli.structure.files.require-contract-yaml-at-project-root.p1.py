# @description The project root must contain a file named contract.yaml.

from helpers.match_directory_entries import has_entry


def check(root):
    if not has_entry(root, "contract.yaml"):
        raise ValueError("Expected file: contract.yaml")
