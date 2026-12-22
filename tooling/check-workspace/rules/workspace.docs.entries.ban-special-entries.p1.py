from helpers.paths import Finding, descendants, is_file, is_folder


def check(shared):
    for path in descendants(shared / "docs"):
        if not is_file(path) and not is_folder(path):
            yield Finding(path, "Move this symlink or special entry outside shared/docs/. "
                          "Keep only regular Markdown files and real directories in the docs tree.")
