"""Check the original command text printed in the Examples section."""

from helpers.run import executable, invoke, load_contract, option_flags, section_entries


def check(root):
    binary = executable(root)
    contract = load_contract(binary)
    text = invoke(binary, "--help").stdout.decode(errors="replace")
    prefix = contract.grammar["prefix"]
    declared = {flag.removeprefix(prefix) for flag in option_flags(section_entries(text, "Options"))
                if flag.startswith(prefix)}
    examples = section_entries(text, "Examples", preserve_layout=True)
    try:
        count = contract.check_text("\n".join(examples), declared)
    except ValueError as error:
        raise ValueError(f"Examples: {error}")
    if not count:
        raise ValueError(f"No formatted examples for {binary.name}.")
    return f"{count} example commands"
