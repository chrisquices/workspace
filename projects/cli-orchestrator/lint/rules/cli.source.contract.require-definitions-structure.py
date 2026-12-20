"""Require named kebab-case definition blocks after metadata."""


def check(root):
    from helpers.contract_layout import INDENT, Section, line

    section = Section(root, "definitions")
    for key, value in section.node.value:
        heading = f"{INDENT}{key.value}:"
        if section.lines[line(key)] != heading or line(value) != line(key) + 1 or value.flow_style:
            section.fail(line(key), f"Write {heading!r} on its own line and indent the definition below it.")
