"""Keep locations separate from human-readable rule messages."""

from dataclasses import dataclass
from typing import Optional


@dataclass(frozen=True)
class Finding:
    message: str
    path: Optional[str] = None
    line: Optional[int] = None
    suggestion: Optional[str] = None


class Violations(ValueError):
    def __init__(self, findings):
        self.findings = list(findings)
        super().__init__("\n".join(item.message for item in self.findings))


def report(rule, priority, path, line, message, suggestion, *, fixed=False):
    return {"rule": rule, "priority": priority, "path": path, "line": line,
            "message": message, "suggestion": suggestion, "fixed": fixed}


def findings_for(error, description):
    if isinstance(error, Violations):
        return error.findings
    message, _, suggestion = str(error).partition("\n\nFix: ")
    cause = error.__cause__
    mark = getattr(cause, "problem_mark", None)
    line = mark.line + 1 if mark is not None else getattr(cause, "lineno", None)
    return [Finding(message, line=line, suggestion=suggestion or description)]
