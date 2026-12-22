from helpers.paths import Finding
from helpers.skills import agent_files, read_skill_document


def check(shared):
    for path in agent_files(shared):
        issue = read_skill_document(path)
        if isinstance(issue, Finding):
            yield issue
