"""Require options by default. Only optional flags may declare required: false."""


def check(root):
    from helpers.contract import contract_path, read_contract
    from helpers.contract_layout import node_at
    from helpers.options import declared_options

    path = contract_path(root)
    document, tree, _ = read_contract(path)
    if not isinstance(document, dict) or "options" not in document:
        return
    if not isinstance(document["options"], list):
        raise ValueError(f"{path.name}: options must be an ordered list.")
    errors = []
    for location, option in declared_options(document):
        if "required" not in option or option["required"] is False:
            continue
        field = node_at(tree, (*location, "required"))
        if field.tag == "!jsonata":
            continue
        errors.append(
            f"{path.name}:{field.start_mark.line + 1}  {option.get('name', 'Option')} is required by default. "
            "Omit required or use required: false for an optional flag."
        )
    if errors:
        raise ValueError("\n".join(errors))
