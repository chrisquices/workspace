# @description Do not use folded YAML values such as >, >- or >+ in contract.yaml.


def check(root):
    from helpers.inspect_contract_yaml import contract_nodes

    lines = sorted(node.start_mark.line + 1 for node in contract_nodes(root)
                   if node.id == "scalar" and node.style == ">")
    if lines:
        raise ValueError("\n".join(f"contract.yaml:{line}  Replace the folded YAML value." for line in lines))
