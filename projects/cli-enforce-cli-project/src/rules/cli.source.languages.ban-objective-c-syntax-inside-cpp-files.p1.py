# @description Keep .cpp files compatible with C++ by moving Objective-C syntax into .mm files.

from helpers.inspect_native_source import inspected_files
from helpers.report_findings import Finding, Violations


def check(root):
    findings = [
        Finding("Objective-C syntax in a .cpp file.", path, syntax.objc_line)
        for path, syntax in inspected_files(root, ".cpp") if syntax.objc_line
    ]
    if findings:
        raise Violations(findings)
