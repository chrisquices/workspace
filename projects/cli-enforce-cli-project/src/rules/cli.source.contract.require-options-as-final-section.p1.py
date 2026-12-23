# @description The last top-level section in contract.yaml must be options.


def check(root):
    from helpers.validate_cli_contract import contract_path, read_yaml

    document, _, _ = read_yaml(contract_path(root))
    if not isinstance(document, dict) or next(reversed(document), None) != "options":
        raise ValueError("contract.yaml: Make options the final section.")
