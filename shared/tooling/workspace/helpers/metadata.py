"""Read flat project metadata with one double-quoted value per line."""

import json


def metadata_file(project):
    path = project / "metadata.yaml"
    return path if not path.is_symlink() and path.is_file() else None


def read_metadata(path):
    data = {}
    for number, line in enumerate(path.read_text(encoding="utf-8").splitlines(), 1):
        if not line.strip():
            continue
        key, separator, value = line.partition(":")
        value = value.strip()
        if not separator or not key.isidentifier() or not value.startswith('"'):
            raise ValueError(f'Line {number}: expected key: "value".')
        if key in data:
            raise ValueError(f"Line {number}: duplicate field {key}.")
        try:
            data[key] = json.loads(value)
        except json.JSONDecodeError as error:
            raise ValueError(f"Line {number}: invalid quoted string for {key}.") from error
    return data


def require_text(metadata, field):
    value = metadata.get(field)
    if not isinstance(value, str) or not value.strip():
        raise ValueError(f"Provide a nonempty string for {field}.")
    return value
