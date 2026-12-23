"""Locate YAML nodes in contract.yaml without evaluating contract expressions."""

from helpers.report_findings import Finding, Violations


def contract_nodes(root):
    from helpers.validate_cli_contract import contract_path, read_yaml

    _, tree, _ = read_yaml(contract_path(root))
    pending = [tree] if tree else []
    seen = set()
    while pending:
        node = pending.pop()
        if id(node) in seen:
            continue
        seen.add(id(node))
        yield node
        if node.id == "mapping":
            pending.extend(child for pair in node.value for child in pair)
        elif node.id == "sequence":
            pending.extend(node.value)


def reject_option_properties(root, properties):
    from helpers.build_contract_options import declared_options
    from helpers.validate_cli_contract import contract_path, read_yaml

    document, tree, _ = read_yaml(contract_path(root))
    errors = []
    for location, option in declared_options(document):
        node = tree
        for part in location:
            if node.id == "sequence":
                node = node.value[part]
            else:
                node = next(value for key, value in node.value if key.value == part)
        for key, _ in node.value:
            if key.value in properties:
                errors.append(Finding(f"Remove '{key.value}' from {option.get('name', 'option')}.",
                                      "contract.yaml", key.start_mark.line + 1))
    if errors:
        raise Violations(errors)


def contract_line(tree, path):
    """Find the closest available YAML location for a contract field."""
    node = tree
    for part in path:
        if node is None:
            return None
        if node.id == "mapping":
            pair = next(((key, child) for key, child in node.value if key.value == part), None)
            if not pair:
                break
            node = pair[1]
        elif node.id == "sequence" and isinstance(part, int) and 0 <= part < len(node.value):
            node = node.value[part]
        else:
            break
    return node.start_mark.line + 1 if node else None
