from helpers.paths import Finding
from helpers.skills import interfaces


def check(workspace):
    for document in interfaces(workspace):
        if document.line(1) != "interface:":
            yield Finding(document.path, "Put exactly 'interface:' on line 1, flush left. "
                          "Place the two indented interface fields directly below it.", 1)
