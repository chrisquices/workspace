from helpers.paths import Finding
from helpers.skills import read_router, skill_files


def check(shared):
    for path in skill_files(shared):
        issue = read_router(path)
        if isinstance(issue, Finding):
            yield issue
