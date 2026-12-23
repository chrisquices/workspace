# @description Each example command in --help must use arguments allowed by contract.yaml.

import shlex

from helpers.invoke_trusted_cli import invoke, trusted_executable
from helpers.read_cli_help_output import is_invocation, section_entries


def check(root, *, trusted_binary=None):
    binary = trusted_executable(root, trusted_binary)
    if binary is None:
        return
    from helpers.validate_cli_contract import Contract

    contract = Contract.from_root(root)
    text = invoke(binary, "--help").stdout.decode("utf-8")
    entries = section_entries(text, "Examples", preserve_layout=True)
    commands = "\n".join(entries).replace("\\\n", " ")
    for number, line in enumerate(commands.splitlines(), 1):
        entry = line.strip()
        if not entry or not is_invocation(entry, binary):
            continue
        try:
            tokens = shlex.split(entry.removeprefix("$ "))
            contract.parse(tokens[1:])
        except ValueError as error:
            raise ValueError(f"Examples line {number}: {error}") from error
