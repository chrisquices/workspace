from helpers.paths import Finding, folders, kebab


def check(shared):
    for folder in folders(shared / "tooling"):
        if not kebab(folder.name):
            yield Finding(folder, "Rename this tool folder using lowercase words or digits separated by single hyphens, "
                          "such as check-workspace. Update the corresponding Composer command path.")
