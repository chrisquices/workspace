# @description The project’s contract.yaml must match the CLI contract schema.


def check(root):
    from helpers.inspect_contract_yaml import contract_line
    from helpers.report_findings import Finding, Violations
    from helpers.validate_cli_contract import contract_errors, contract_path, contract_schema, read_contract

    with contract_errors():
        document, tree, _ = read_contract(contract_path(root))
        findings = [
            Finding(error.message, "contract.yaml", contract_line(tree, error.absolute_path))
            for error in contract_schema().iter_errors(document)
        ]
        if findings:
            raise Violations(findings)
