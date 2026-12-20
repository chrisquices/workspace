"""Require metadata on line one followed by id, title, description and one blank line."""


def check(root):
    from helpers.contract_layout import INDENT, Section, line

    section = Section(root, "metadata")
    fields = section.schema["required"]
    for number, (name, (key, value)) in enumerate(zip(fields, section.node.value), 1):
        prefix = f"{INDENT}{name}: "
        if (line(key) != number or not section.lines[number].startswith(prefix)
                or value.start_mark.column != len(prefix) or value.end_mark.line != number):
            section.fail(number, f"Write {prefix!r} followed by a single-line value.")
    if section.end != len(fields) + 1:
        section.fail(len(fields) + 1, "Leave one empty line after metadata.")
