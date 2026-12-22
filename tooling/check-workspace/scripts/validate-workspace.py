#!/usr/bin/env python3
"""Apply opt-in rule fixes, then report remaining workspace violations."""

from pathlib import Path
import re
import runpy
import shutil
import sys
import textwrap


TOOL = Path(__file__).resolve().parents[1]
ROOT = TOOL.parents[1]
sys.dont_write_bytecode = True
sys.path.insert(0, str(TOOL))

from helpers.documents import read_lines, read_links
from helpers.paths import Finding, entries, is_file, kebab
from helpers.skills import read_skill_document


def rule_identity(path):
    if not is_file(path):
        raise ValueError("Move the entry out of rules/ or replace it with a regular Python rule file.")
    parts = path.name.split(".")
    if len(parts) != 6 or parts[-1] != "py":
        raise ValueError("Rename the rule to scope.domain.subject.action.p<number>.py under rules/.")
    if not all(kebab(part) for part in parts[:4]):
        raise ValueError("Use lowercase kebab-case for the scope, domain, subject and action.")
    if not parts[3].startswith(("require-", "ban-")):
        raise ValueError("Start the action with require- or ban- and name one policy.")
    if not re.fullmatch(r"p[0-9]+", parts[4]):
        raise ValueError("End the rule filename with a numeric priority such as .p1.py.")
    return int(parts[4][1:]), ".".join(parts[:4])


def discover():
    rules = []
    names = {}
    errors = []
    for path in entries(TOOL / "rules"):
        if path.suffix != ".py":
            continue
        try:
            priority, name = rule_identity(path)
            if name in names:
                raise ValueError(f"Duplicates {names[name]}. Give each policy a unique ID before its priority.")
            module = runpy.run_path(str(path))
            check, fix = module.get("check"), module.get("fix")
            if not callable(check):
                raise ValueError("Define check(workspace) and yield a Finding for each violation.")
            if fix is not None and not callable(fix):
                raise ValueError("Define fix(path) as a function or omit it for a report-only rule.")
        except Exception as error:
            errors.append(f"{path.relative_to(ROOT)}  {error}")
            continue
        names[name] = path.name
        rules.append((priority, name, path, check, fix))
    if not rules and not errors:
        raise ValueError("No rules found. Restore the Python rules under tooling/check-workspace/rules/.")
    return sorted(rules), errors


def apply_fixes(rules, errors):
    fixed = set()
    # A spacing correction can reveal another fixed-position violation. Each rule
    # may change a given path only once, even if it reported several lines.
    while not errors:
        previous = len(fixed)
        for priority, name, path, check, fix in rules:
            if fix is None:
                continue
            try:
                for target in sorted({issue.path for issue in check(ROOT)}):
                    relative = target.relative_to(ROOT)
                    if ".." in relative.parts or target.is_symlink() or target.resolve() != target:
                        continue
                    if (name, target) not in fixed and fix(target):
                        fixed.add((name, target))
                        print(f"Fixed {target.relative_to(ROOT)}  [{name}.p{priority}]")
            except Exception as error:
                errors.append(f"{path.relative_to(ROOT)}  Fix failed ({type(error).__name__})  {error}")
        if len(fixed) == previous:
            break
        entries.cache_clear()
        read_skill_document.cache_clear()
        read_lines.cache_clear()
        read_links.cache_clear()
    return len(fixed)


def print_findings(findings):
    width = max(1, min(100, shutil.get_terminal_size().columns - 1))
    divider = "─" * min(72, width)
    for number, (priority, target, line, name, message) in enumerate(sorted(findings), 1):
        location = f"{target}:{line}" if line else target
        prefix = f"{number}. "
        indent = " " * len(prefix)
        print(f"{prefix}{location}\n{indent}[{name}.p{priority}]\n", file=sys.stderr)
        for paragraph in message.splitlines():
            print(textwrap.fill(paragraph, width=width, initial_indent=indent, subsequent_indent=indent,
                                break_long_words=False, break_on_hyphens=False), file=sys.stderr)
        print(f"\n{divider}\n", file=sys.stderr)


def main():
    if len(sys.argv) != 1:
        raise ValueError("Run composer check:workspace from the workspace root without a project argument.")
    rules, errors = discover()
    fixed = apply_fixes(rules, errors)
    findings = []
    for priority, name, path, check, _ in rules:
        try:
            for issue in check(ROOT):
                if not isinstance(issue, Finding):
                    raise TypeError("Yield Finding(path, message, line) from check(workspace).")
                target = issue.path.relative_to(ROOT).as_posix()
                findings.append((priority, target, issue.line or 0, name, issue.message))
        except Exception as error:
            errors.append(f"{path.relative_to(ROOT)}  Rule failed ({type(error).__name__})  {error}")

    for error in errors:
        print(error, file=sys.stderr)
    print_findings(findings)
    print(f"Rules: {len(rules)}. Fixes: {fixed}. Violations: {len(findings)}. Rule errors: {len(errors)}.")
    return 2 if errors else int(bool(findings))


if __name__ == "__main__":
    try:
        sys.exit(main())
    except (OSError, ValueError) as error:
        print(error, file=sys.stderr)
        sys.exit(2)
