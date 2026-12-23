# @description The project root must contain a file named contract.yaml.

from helpers.match_directory_entries import has_entry


TARGET = "contract.yaml"
SUGGESTION = "Create contract.yaml in the project root."


def check(root):
    if not has_entry(root, "contract.yaml"):
        raise ValueError("contract.yaml is missing or is not a regular file at the project root.")
