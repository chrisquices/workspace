# @description Each example command in --help must use arguments allowed by contract.yaml.

from helpers.invoke_trusted_cli import invoke, trusted_executable
from helpers.read_cli_help_output import section_entries
from helpers.validate_command_examples import validate_examples


def check(root, *, trusted_binary=None):
    binary = trusted_executable(root, trusted_binary)
    if binary is None:
        return
    text = invoke(binary, "--help").stdout.decode("utf-8")
    entries = section_entries(text, "Examples", preserve_layout=True)
    validate_examples(root, binary.name, "\n".join(entries), "Examples")
