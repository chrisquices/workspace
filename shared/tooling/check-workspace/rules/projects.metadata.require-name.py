"""Require a nonempty project name."""

from helpers.metadata import require_text


def check(path, metadata):
    require_text(metadata, "name")
