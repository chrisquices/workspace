from helpers.paths import Finding
from helpers.skills import interfaces


def check(shared):
    for document in interfaces(shared):
        for number in (2, 3):
            line = document.line(number)
            if line and line.strip() and line != "  " + line.lstrip():
                yield Finding(document.path, f"Indent line {number} with exactly two spaces under interface:. "
                              "Use spaces for YAML indentation and align both keys.", number)
