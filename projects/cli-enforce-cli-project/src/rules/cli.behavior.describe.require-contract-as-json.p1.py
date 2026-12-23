# @description Running --describe must print the complete contract.yaml document as JSON.

import json

from helpers.invoke_trusted_cli import invoke, trusted_executable
from helpers.read_cli_json_response import read_response


def check(root, *, trusted_binary=None):
    binary = trusted_executable(root, trusted_binary)
    if binary is None:
        return
    from helpers.validate_cli_contract import contract_path, json_value, read_yaml

    document, _, _ = read_yaml(contract_path(root))
    actual = read_response(invoke(binary, "--describe"))
    if json.dumps(actual, sort_keys=True) != json.dumps(json_value(document), sort_keys=True):
        raise ValueError("--describe must return the complete contents of contract.yaml as JSON.")
