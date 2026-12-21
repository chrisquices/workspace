"""Use lowercase kebab-case for project directory names."""

import re


def check(project):
    if not re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*", project.name):
        raise ValueError("Use a lowercase kebab-case project directory name.")
