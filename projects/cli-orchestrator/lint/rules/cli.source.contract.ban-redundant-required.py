"""Require options by default. Only optional flags may declare required: false."""


def check(root):
    from helpers.contract import contract_path, read_yaml

    path = contract_path(root)
    document, tree, _ = read_yaml(path)
    if not isinstance(document, dict) or "options" not in document:
        return
    options = document["options"]
    if not isinstance(options, dict):
        raise ValueError(f"{path.name}: options must be a mapping.")
    section = next(value for key, value in tree.value if key.value == "options")
    errors = []
    for key, node in section.value:
        option = options[key.value]
        if not isinstance(option, dict):
            raise ValueError(f"{path.name}:{key.start_mark.line + 1}  Expected an option mapping.")
        if "required" not in option or option["required"] is False:
            continue
        field = next((k for k, _ in node.value if k.value == "required"), key)
        errors.append(
            f"{path.name}:{field.start_mark.line + 1}  {key.value} is required by default. "
            "Omit required or use required: false for an optional flag."
        )
    if errors:
        raise ValueError("\n".join(errors))
