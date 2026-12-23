# @description Use .cpp for general C++ logic, .mm for Objective-C++ and Apple framework integration, .hpp for C++ headers and .metal for GPU shaders. Keep build scripts in src/tools.

from helpers.inspect_native_source import SOURCE_EXTENSIONS, source_files
from helpers.report_findings import Finding, Violations


# These files describe the checker and its dependencies, not executable code.
DATA_EXTENSIONS = {".json", ".yaml", ".yml", ".txt", ".md"}


def check(root):
    findings = []
    for path in source_files(root):
        if path.suffix in SOURCE_EXTENSIONS or path.suffix in DATA_EXTENSIONS:
            continue
        findings.append(Finding("Unsupported application source extension.", str(path.relative_to(root))))
    if findings:
        raise Violations(findings)
