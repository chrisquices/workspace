"""Discover local Python rules and collect each project's violations."""

from collections import Counter
from dataclasses import dataclass
from inspect import signature
from typing import Callable, Optional
import os
import re
import runpy

from helpers.locate_dist_executable import executable
from helpers.parse_cli_arguments import TOOL, in_workspace
from helpers.report_findings import findings_for, report


SEGMENT = r"[a-z0-9]+(?:-[a-z0-9]+)*"
RULE = re.compile(rf"(cli\.{SEGMENT}\.{SEGMENT}\.(?:require|ban)-{SEGMENT})\.p([1-9][0-9]*)\.py")


@dataclass
class Rule:
    name: str
    priority: int
    description: str
    check: Callable
    path: str
    suggestion: str
    repair: Optional[Callable]

    def findings(self, error, *, fixed=False):
        for item in findings_for(error, self.suggestion):
            yield report(self.name, self.priority, item.path or self.path, item.line,
                         item.message or self.description, item.suggestion or self.suggestion, fixed=fixed)

    def failure(self, error):
        return report(self.name, self.priority, self.path, None, f"{type(error).__name__}: {error}",
                      "Resolve the check error and rerun the enforcer.")


def discover_rules(root):
    folder = TOOL / "rules"
    if folder.is_symlink() or not folder.is_dir():
        raise ValueError(f"Expected a rules folder at {folder}.")
    rules = {}
    for path in sorted(folder.iterdir()):
        if path.name in {".DS_Store", "__pycache__"}:
            continue
        match = RULE.fullmatch(path.name)
        if not match or path.is_symlink() or not path.is_file():
            raise ValueError(f"Invalid rule file: {path.name}")
        name, priority = match.groups()
        if name in rules:
            raise ValueError(f"Duplicate rule: {name}")
        with path.open(encoding="utf-8") as stream:
            description = next((line.partition("@description ")[2].strip()
                                for line in stream if line.strip().startswith("# @description ")), "")
        module = runpy.run_path(str(path))
        check = module.get("check")
        if not description or not callable(check):
            raise ValueError(f"{path.name} needs @description and check(root).")
        target = "."
        if name.startswith(("cli.binary.", "cli.behavior.")):
            target = "dist/" + root.name.removeprefix("cli-")
        elif name.startswith("cli.source.contract."):
            target = "contract.yaml"
        elif name.startswith("cli.source."):
            target = "src"
        rules[name] = Rule(name, int(priority), description, check, module.get("TARGET", target),
                           module.get("SUGGESTION", description), module.get("repair"))
    if not rules:
        raise ValueError(f"No rules found in {folder}.")
    return sorted(rules.values(), key=lambda rule: (rule.priority, rule.name))


def repair_violations(root, rules, errors):
    """Capture the original findings before running each shared repair once."""
    before = {}
    if not in_workspace(root) or not root.name.startswith("cli-"):
        return before
    repairs = {}
    for rule in rules:
        if rule.repair is None:
            continue
        try:
            rule.check(root)
        except ValueError as error:
            before[rule.name] = list(rule.findings(error, fixed=True))
            repairs.setdefault(rule.repair, rule)
        except Exception:
            # The final pass reports execution errors without attempting a repair.
            continue
    for repair, rule in repairs.items():
        try:
            repair(root)
        except Exception as error:
            errors.append(rule.failure(error))
    return before


def run_rules(root):
    rules = discover_rules(root)
    dist = root / "dist"
    built = dist.exists() or dist.is_symlink()
    skipped = Counter()
    violations = []
    errors = []
    fixed = []
    before = repair_violations(root, rules, errors)
    passed = 0
    binary = None
    trusted = None
    if built:
        try:
            binary = executable(root)
        except ValueError:
            # Distribution rules report missing or invalid files.
            binary = None
        if binary is not None:
            if os.environ.get("CLI_TRUSTED_BINARY") == str(binary):
                trusted = binary
            else:
                errors.append(report(None, None, str(binary.relative_to(root)), None,
                                     "The executable has not been marked as trusted.",
                                     f"Set CLI_TRUSTED_BINARY to {binary} only if you trust this build."))
    contract = root / "contract.yaml"
    has_contract = not contract.is_symlink() and contract.is_file()
    for rule in rules:
        name = rule.name
        if name.startswith("cli.source.contract.") and not has_contract:
            skipped["No regular contract.yaml"] += 1
            continue
        launches_cli = "trusted_binary" in signature(rule.check).parameters
        if name.startswith(("cli.binary.", "cli.behavior.")):
            if not built:
                skipped["No dist folder"] += 1
                continue
            if binary is None and (launches_cli or not name.startswith("cli.binary.distribution.")):
                skipped["No usable executable"] += 1
                continue
        if launches_cli and trusted is None:
            skipped["No trusted executable supplied"] += 1
            continue
        kwargs = {"trusted_binary": trusted} if launches_cli else {}
        try:
            rule.check(root, **kwargs)
        except ValueError as error:
            violations.extend(rule.findings(error))
        except Exception as error:
            errors.append(rule.failure(error))
        else:
            if name in before:
                fixed.extend(before[name])
            else:
                passed += 1
    return {"project": str(root), "total": len(rules), "passed": passed,
            "skipped": skipped, "fixed": fixed, "violations": violations, "errors": errors}
