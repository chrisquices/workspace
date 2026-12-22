"""Keep the card description within eight words and two explicit lines."""

from helpers.metadata import require_text


def check(path, metadata):
    description = require_text(metadata, "short_description")
    if len(description.splitlines()) > 2:
        raise ValueError("Use at most two lines for short_description.")
    count = len(description.split())
    if count > 8:
        raise ValueError(f"Use at most eight words for short_description. Found {count}.")
