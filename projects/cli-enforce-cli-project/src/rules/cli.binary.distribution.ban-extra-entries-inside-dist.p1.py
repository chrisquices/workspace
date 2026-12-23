# @description When dist exists, it may contain only the expected CLI executable.

from helpers.report_findings import Finding, Violations

from helpers.locate_dist_executable import expected_binary


def check(root):
    binary = expected_binary(root)
    if binary is None:
        return
    extra = sorted(path.name for path in binary.parent.iterdir() if path.name != binary.name)
    if extra:
        raise Violations(Finding("Unexpected entry.", "dist/" + name) for name in extra)
