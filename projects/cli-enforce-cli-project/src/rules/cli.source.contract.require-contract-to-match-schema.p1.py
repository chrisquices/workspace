# @description The project’s contract.yaml must match the CLI contract schema.


def check(root):
    from helpers.validate_cli_contract import contract_errors, contract_path, contract_schema, read_contract

    with contract_errors():
        document, _, _ = read_contract(contract_path(root))
        contract_schema().validate(document)
