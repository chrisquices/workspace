"""Reject literal paths to neighboring cli-* checkouts."""

from helpers.paths import check_paths


def check(root):
    return check_paths(
        root,
        r"(([.][.]/)+|(~|\$HOME|\$\{HOME\})/Projects/)cli-[[:alnum:]][[:alnum:]_.-]*",
        "Keep the build independent of neighboring CLI checkouts.",
    )
