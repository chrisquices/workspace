# @description Do not use YAML comments in contract.yaml. Hash signs inside values are allowed.

from helpers.report_findings import Finding, Violations


def check(root):
    from ruamel.yaml import YAML
    from ruamel.yaml.error import YAMLError
    from helpers.validate_cli_contract import contract_path

    path = contract_path(root)
    source = path.read_text(encoding="utf-8-sig")
    try:
        for token in YAML(typ="rt").scan(source):
            pending = [token.comment]
            while pending:
                part = pending.pop()
                if isinstance(part, (list, tuple)):
                    pending.extend(part)
                elif part is not None and "#" in part.value:
                    raise Violations([Finding("Remove the YAML comment.", "contract.yaml", part.start_mark.line + 1)])
    except YAMLError as error:
        raise ValueError(f"{path.name}: {error}") from error
