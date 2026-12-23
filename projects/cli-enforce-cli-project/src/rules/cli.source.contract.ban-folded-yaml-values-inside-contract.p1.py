# @description Do not use folded YAML values such as >, >- or >+ in contract.yaml.

from helpers.report_findings import Finding, Violations


def check(root):
    from helpers.inspect_contract_yaml import contract_nodes

    lines = sorted(node.start_mark.line + 1 for node in contract_nodes(root)
                   if node.id == "scalar" and node.style == ">")
    if lines:
        raise Violations(Finding("Folded YAML value.", "contract.yaml", line,
                                 "Replace the folded value with a single line.") for line in lines)
