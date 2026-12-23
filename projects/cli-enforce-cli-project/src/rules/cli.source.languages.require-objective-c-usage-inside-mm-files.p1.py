# @description Each .mm file must use Objective-C syntax. Use .cpp for plain C++ implementations.

from helpers.inspect_native_source import inspected_files
from helpers.report_findings import Finding, Violations


def check(root):
    findings = []
    for path, syntax in inspected_files(root, ".mm"):
        if not syntax.objc_line:
            action = ("Use an Objective-C++ entry point." if path == "src/main.mm"
                      else "Move plain C++ code to a .cpp file.")
            findings.append(Finding("No Objective-C syntax found.", path, suggestion=action))
    if findings:
        raise Violations(findings)
