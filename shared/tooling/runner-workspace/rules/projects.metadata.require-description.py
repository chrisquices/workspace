"""Require a nonempty project description."""

from helpers.metadata import require_text


def check(path, metadata):
    require_text(metadata, "description")
