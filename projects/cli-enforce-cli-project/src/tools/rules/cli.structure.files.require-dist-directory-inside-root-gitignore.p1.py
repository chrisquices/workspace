# @description The root .gitignore must exclude the dist folder.


def check(root):
    from pathspec import GitIgnoreSpec

    path = root / ".gitignore"
    if path.is_symlink() or not path.is_file():
        return
    with path.open(encoding="utf-8-sig") as stream:
        patterns = GitIgnoreSpec.from_lines(stream)
    if not patterns.match_file("dist/"):
        raise ValueError("Add /dist/ to the root .gitignore after any conflicting patterns.")
