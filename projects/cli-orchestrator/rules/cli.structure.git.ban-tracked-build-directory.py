"""Reject Git-tracked files under .build/"""

from helpers.tracked import ban_tracked


def check(root):
    return ban_tracked(root, ".build/")
