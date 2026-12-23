# @description Leave exactly one empty line between metadata and the next section in contract.yaml.

from helpers.apply_project_fixes import format_contract as repair
from helpers.report_findings import Finding, Violations


TARGET = "contract.yaml"


def check(root):
    from helpers.validate_cli_contract import contract_path, read_yaml

    _, tree, lines = read_yaml(contract_path(root))
    if tree is None or tree.id != "mapping":
        return
    for index, (key, _) in enumerate(tree.value[:-1]):
        if key.value != "metadata":
            continue
        start = tree.value[index + 1][0].start_mark.line
        if start < 2 or lines[start - 1] != "" or not lines[start - 2].strip():
            raise Violations([Finding("Expected one blank line after metadata.", "contract.yaml", start + 1)])
