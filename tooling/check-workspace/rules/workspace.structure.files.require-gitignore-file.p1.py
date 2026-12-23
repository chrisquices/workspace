from helpers.paths import Finding, has_file


def check(workspace):
    if not has_file(workspace, ".gitignore"):
        yield Finding(workspace / ".gitignore", "Restore the root .gitignore file from version control "
                      "before staging changes so local credentials and generated dependencies stay excluded.")
