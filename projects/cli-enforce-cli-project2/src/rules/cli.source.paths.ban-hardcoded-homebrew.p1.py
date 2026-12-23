"""Reject explicit Homebrew installation paths."""

from helpers.paths import check_paths


def check(root):
    return check_paths(
        root,
        r"/(opt/homebrew|usr/local/(Cellar|Homebrew|opt|Caskroom))(/|[^[:alnum:]_.-]|$)",
        "Discover the dependency through PATH, pkg-config or brew --prefix.",
    )
