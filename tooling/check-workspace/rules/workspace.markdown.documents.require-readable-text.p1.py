from helpers.documents import documents, read_lines
from helpers.paths import Finding


def check(workspace):
    for _, path in documents(workspace):
        result = read_lines(path)
        if isinstance(result, Finding):
            yield result
