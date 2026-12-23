"""Ban YAML folded scalars in CLI contracts, including >, >- and >+."""


def check(root):
    from helpers.contract import contract_path, read_yaml

    path = contract_path(root)
    _, tree, _ = read_yaml(path)
    pending = [tree] if tree else []
    lines = set()
    while pending:
        node = pending.pop()
        if node.id == "mapping":
            pending.extend(child for pair in node.value for child in pair)
        elif node.id == "sequence":
            pending.extend(node.value)
        elif node.style == ">":
            lines.add(node.start_mark.line + 1)

    if lines:
        raise ValueError("\n".join(
            f"{path.name}:{line}  Folded YAML values are forbidden. Write the value on one line."
            for line in sorted(lines)
        ))
