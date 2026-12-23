"""Validate CLI examples as arguments without running the documented commands."""

from helpers.report_findings import Finding, Violations

import re
import shlex


def validate_examples(root, executable, text, label, *, markdown=False):
    from helpers.validate_cli_contract import Contract

    program = rf"(?:[^\s\x60]*/)?{re.escape(executable)}"
    if markdown and (root / "src/main.py").is_file():
        program = rf"(?:{program}(?:\.py)?|(?:\./)?src/main\.py)"
    command = re.compile(rf"^(?:\$ )?{program}(?=\s|$)")
    contract = None
    continued = ""
    for number, line in enumerate(text.splitlines(), 1):
        if not continued:
            start = number
        if line.endswith("\\"):
            continued += line[:-1] + " "
            continue
        entry = (continued + line).strip()
        continued = ""
        candidates = [entry]
        if markdown:
            candidates.extend(re.findall(r"\x60([^\x60]+)\x60", entry))
        for candidate in candidates:
            match = command.match(candidate)
            if not match:
                continue
            if markdown and not candidate[match.end():].strip() and not candidate.startswith("$ "):
                continue
            if contract is None:
                contract = Contract.from_root(root)
            try:
                contract.parse(shlex.split(candidate.removeprefix("$ "))[1:])
            except ValueError as error:
                raise Violations([Finding(str(error), label if markdown else None, start)]) from error
    if continued and command.match(continued.strip()):
        raise Violations([Finding("Incomplete command continuation.", label if markdown else None, start)])
