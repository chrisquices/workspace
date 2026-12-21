"""Read one project metadata file using safe YAML with unique keys."""


def metadata_file(project):
    path = project / "metadata.yaml"
    return path if not path.is_symlink() and path.is_file() else None


def read_metadata(path):
    try:
        from ruamel.yaml import YAML, YAMLError
    except ImportError as error:
        raise ImportError(
            "Install the Workspace YAML parser with python3 -m pip install "
            "--target shared/tooling/workspace/vendor -r shared/tooling/workspace/requirements.txt"
        ) from error
    try:
        data = YAML(typ="safe", pure=True).load(path.read_text(encoding="utf-8"))
    except (YAMLError, RecursionError) as error:
        raise ValueError(f"Invalid YAML: {error}") from error
    if not isinstance(data, dict) or not all(isinstance(key, str) for key in data):
        raise ValueError("Expected a YAML mapping with text keys.")
    return data


def require_text(metadata, field):
    value = metadata.get(field)
    if not isinstance(value, str) or not value.strip():
        raise ValueError(f"Provide a nonempty string for {field}.")
    return value
