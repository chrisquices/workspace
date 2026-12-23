# @description The root .gitignore must exclude the dist folder.

from helpers.apply_project_fixes import update_ignore_file as repair


TARGET = ".gitignore"


def check(root):
    from helpers.match_directory_entries import ignores_dist

    path = root / ".gitignore"
    if path.is_symlink() or not path.is_file():
        return
    if not ignores_dist(path.read_text(encoding="utf-8-sig")):
        raise ValueError("Add /dist/ to the root .gitignore after any conflicting patterns.")
