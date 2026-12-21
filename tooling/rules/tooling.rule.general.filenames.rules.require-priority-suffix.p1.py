"""End rule names with a nonnegative, safe integer priority before the extension."""

import re


MAX_PRIORITY = (1 << 53) - 1


def check(files):
    for name, parts in files.items():
        if len(parts) != 8 or parts[1] != "rule":
            continue
        priority = parts[6]
        if not re.fullmatch(r"p[0-9]+", priority) or int(priority[1:]) > MAX_PRIORITY:
            yield name, f"Use p followed by a whole number from 0 through {MAX_PRIORITY} before the extension."
