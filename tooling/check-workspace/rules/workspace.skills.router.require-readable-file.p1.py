from helpers.paths import Finding
from helpers.skills import read_skill_document, skill_files


def check(workspace):
    for path in skill_files(workspace):
        issue = read_skill_document(path)
        if isinstance(issue, Finding):
            yield issue
