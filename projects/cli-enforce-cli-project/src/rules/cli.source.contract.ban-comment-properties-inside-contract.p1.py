# @description No mapping in contract.yaml may contain a $comment property.

from helpers.report_findings import Finding, Violations


def check(root):
    from helpers.inspect_contract_yaml import contract_nodes

    for node in contract_nodes(root):
        if node.id == "mapping":
            for key, _ in node.value:
                if key.value == "$comment":
                    raise Violations([Finding("Remove the $comment property.", "contract.yaml", key.start_mark.line + 1)])
