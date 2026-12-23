from helpers.paths import Finding
from helpers.skills import interfaces


def check(workspace):
    for document in interfaces(workspace):
        if len(document.lines) > 3:
            yield Finding(document.path, "End openai.yaml after short_description on line 3. "
                          "Remove any additional fields or blank lines and keep detailed guidance in references/.", 4)
