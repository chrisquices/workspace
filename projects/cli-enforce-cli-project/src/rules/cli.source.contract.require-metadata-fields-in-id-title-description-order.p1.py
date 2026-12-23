# @description In contract.yaml, list metadata fields in this order: id, title, description.


def check(root):
    from helpers.validate_cli_contract import contract_path, read_yaml

    document, _, _ = read_yaml(contract_path(root))
    metadata = document.get("metadata") if isinstance(document, dict) else None
    if not isinstance(metadata, dict) or list(metadata) != ["id", "title", "description"]:
        raise ValueError("contract.yaml: List metadata fields in order: id, title, description.")
