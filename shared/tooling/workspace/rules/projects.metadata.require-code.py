"""Require a nonempty project code."""

from helpers.metadata import require_text


def check(path, metadata):
    require_text(metadata, "code")
