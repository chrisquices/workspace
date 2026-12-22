from helpers.paths import Finding
from helpers.skills import routers


def check(shared):
    for router in routers(shared):
        for n in range(2, len(router.lines) + 1):
            if not router.line(n).strip() and not router.line(n - 1).strip():
                yield Finding(router.path, f"Remove the extra blank line at line {n}. "
                              "Keep one empty line between router sections.", n)
