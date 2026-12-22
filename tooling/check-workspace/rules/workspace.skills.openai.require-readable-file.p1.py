from helpers.paths import Finding
from helpers.skills import agent_files, read_skill_document


def check(workspace):
    for path in agent_files(workspace):
        issue = read_skill_document(path)
        if isinstance(issue, Finding):
            yield issue
