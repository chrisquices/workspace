# @description The last top-level section in contract.yaml must be options.

from helpers.apply_project_fixes import format_contract as repair
from helpers.inspect_contract_yaml import contract_line
from helpers.report_findings import Finding, Violations


TARGET = "contract.yaml"


def check(root):
    from helpers.validate_cli_contract import contract_path, read_yaml

    document, tree, _ = read_yaml(contract_path(root))
    if not isinstance(document, dict) or next(reversed(document), None) != "options":
        raise Violations([Finding("Options must be the last section.", TARGET, contract_line(tree, ["options"]))])
