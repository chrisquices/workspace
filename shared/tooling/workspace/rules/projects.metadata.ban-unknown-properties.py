"""Reject unrecognized project metadata fields."""

FIELDS = {"name", "code", "description", "short_description"}


def check(path, metadata):
    unknown = sorted(metadata.keys() - FIELDS)
    if unknown:
        raise ValueError(f"Unknown metadata fields: {', '.join(unknown)}.")
