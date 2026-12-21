"""All declared CLI options require explicit values. Ban optionality and defaults."""


def check(root):
    from helpers.contract import contract_path, read_contract
    from helpers.contract_layout import node_at
    from helpers.options import declared_options

    path = contract_path(root)
    document, tree, _ = read_contract(path)
    if not isinstance(document, dict) or not isinstance(document.get("options"), list):
        raise ValueError(f"{path.name}: declare all options in an ordered options list.")

    errors = []
    for location, option in declared_options(document):
        for key in ("required", "optional", "default", "default-value"):
            if key in option:
                field = node_at(tree, (*location, key))
                errors.append(
                    f"{path.name}:{field.start_mark.line + 1}  Remove '{key}' from {option.get('name', 'option')}. "
                    "Every option requires an explicit value."
                )
    if errors:
        raise ValueError("\n".join(errors))
