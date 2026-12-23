# @description Access Apple frameworks from .mm implementations instead of including them in .cpp files.

from helpers.inspect_native_source import inspected_files
from helpers.report_findings import Finding, Violations


def check(root):
    findings = [
        Finding(f"Direct dependency on the {syntax.framework} framework.", path, syntax.framework_line)
        for path, syntax in inspected_files(root, ".cpp") if syntax.framework_line
    ]
    if findings:
        raise Violations(findings)
