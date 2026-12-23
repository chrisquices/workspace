# @description The first line of contract.yaml must be exactly "metadata:".

from helpers.apply_project_fixes import format_contract as repair
from helpers.report_findings import Finding, Violations


TARGET = "contract.yaml"


def check(root):
    from helpers.validate_cli_contract import contract_path

    with contract_path(root).open(encoding="utf-8-sig") as stream:
        if stream.readline().rstrip("\n") != "metadata:":
            raise Violations([Finding("Expected metadata: on the first line.", "contract.yaml", 1)])
