from helpers.fixes import edit_lines
from helpers.paths import Finding
from helpers.skills import routers


def fix(path):
    def edit(lines):
        for index in range(len(lines) - 1, 0, -1):
            if not lines[index].strip() and not lines[index - 1].strip():
                del lines[index]

    return edit_lines(path, edit)


def check(workspace):
    for router in routers(workspace):
        for n in range(2, len(router.lines) + 1):
            if not router.line(n).strip() and not router.line(n - 1).strip():
                yield Finding(router.path, f"Remove the extra blank line at line {n}. "
                              "Keep one empty line between router sections.", n)
