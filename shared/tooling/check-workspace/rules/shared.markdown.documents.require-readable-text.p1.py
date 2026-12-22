from helpers.documents import documents, read_lines
from helpers.paths import Finding


def check(shared):
    for _, path in documents(shared):
        result = read_lines(path)
        if isinstance(result, Finding):
            yield result
