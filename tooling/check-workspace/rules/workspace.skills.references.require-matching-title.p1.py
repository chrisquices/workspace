from helpers.documents import reference_lines
from helpers.paths import Finding


def check(workspace):
    for path, line in reference_lines(workspace, 1):
        if line and line.startswith("# "):
            title = " ".join(word.capitalize() for word in path.stem.split("-"))
            if line[2:] != title:
                yield Finding(path, f"Set line 1 to '# {title}' to match {path.name}. "
                              "Replace hyphens with spaces and capitalize each word.", 1)
