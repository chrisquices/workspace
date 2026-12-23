from helpers.paths import Finding, is_folder, kebab, naming_entries


def check(workspace):
    for path in naming_entries(workspace):
        if not is_folder(path):
            continue
        # npm requires this exact root directory name.
        if path.parent == workspace and path.name == "node_modules":
            continue
        name = path.name.removeprefix(".") if path.parent == workspace else path.name
        if not kebab(name):
            yield Finding(path, "Rename this folder using lowercase words or digits separated by single hyphens, "
                          "such as setup-guides/. Update links, imports and commands that use the old path.")
