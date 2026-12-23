# @description No mapping in contract.yaml may contain a $comment property.


def check(root):
    from helpers.inspect_contract_yaml import contract_nodes

    for node in contract_nodes(root):
        if node.id == "mapping":
            for key, _ in node.value:
                if key.value == "$comment":
                    raise ValueError(f"contract.yaml:{key.start_mark.line + 1}  Remove the $comment property.")
