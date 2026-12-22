from helpers.paths import Finding, folders


def check(workspace):
    for folder in folders(workspace):
        # Remove this temporary exception when the apps/ migration is complete.
        if folder.name == "apps":
            continue
        if folder.name not in {"projects", "docs", "skills", "tooling", ".github", "node_modules", "vendor"}:
            yield Finding(folder, "The workspace root contains projects/, docs/, skills/ and tooling/. "
                          "Optional folders are .github/, node_modules/ and vendor/. Keep apps/ during migration. "
                          "Identify the owner before moving anything and preserve repository metadata.")
