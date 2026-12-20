"""Reject Git-tracked files under dist/"""

from helpers.tracked import ban_tracked


def check(root):
    return ban_tracked(root, "dist/")
