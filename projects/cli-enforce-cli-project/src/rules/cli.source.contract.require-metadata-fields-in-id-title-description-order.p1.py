# @description In contract.yaml, list metadata fields in this order: id, title, description.

from helpers.apply_project_fixes import format_contract as repair
from helpers.inspect_contract_yaml import contract_line
from helpers.report_findings import Finding, Violations


TARGET = "contract.yaml"


def check(root):
    from helpers.validate_cli_contract import contract_path, read_yaml

    document, tree, _ = read_yaml(contract_path(root))
    metadata = document.get("metadata") if isinstance(document, dict) else None
    if not isinstance(metadata, dict) or list(metadata) != ["id", "title", "description"]:
        raise Violations([Finding("Metadata fields are missing or out of order.", TARGET, contract_line(tree, ["metadata"]))])
