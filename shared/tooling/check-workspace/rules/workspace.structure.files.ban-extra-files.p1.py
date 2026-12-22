from helpers.paths import Finding, entries, is_file, is_folder


def check(shared):
    for path in entries(shared.parent):
        if is_folder(path):
            continue
        if not is_file(path) or path.name not in {".deptrac.cache", ".gitignore", "AGENTS.md", "TODO.md"}:
            yield Finding(path, "Only .deptrac.cache, .gitignore, AGENTS.md and TODO.md may be files at the "
                          "workspace root. Identify the owner of this entry and keep generated files outside the root.")
