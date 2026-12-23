# @description The first line of contract.yaml must be exactly "metadata:".


def check(root):
    from helpers.validate_cli_contract import contract_path

    with contract_path(root).open(encoding="utf-8-sig") as stream:
        if stream.readline().rstrip("\n") != "metadata:":
            raise ValueError("contract.yaml:1  Start the file with metadata:")
