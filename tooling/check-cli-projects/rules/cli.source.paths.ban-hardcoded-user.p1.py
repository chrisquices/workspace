"""Reject literal paths into a specific user's home directory."""

from helpers.paths import check_paths


def check(root):
    return check_paths(
        root,
        r"/(Users|home)/[[:alnum:]_.-]+",
        "Use a project-relative path or resolve the current user's home directory.",
        exceptions=("/Users/Shared",),
    )
