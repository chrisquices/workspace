from helpers.paths import Finding, folders


def check(shared):
    for folder in folders(shared.parent):
        # Remove this temporary exception when the apps/ migration is complete.
        if folder.name == "apps":
            continue
        if folder.name not in {"projects", "shared", ".github"}:
            yield Finding(folder, "Only projects/, shared/ and optional .github/ belong at the workspace root. "
                          "Review the folder's owner and purpose before relocating anything. Preserve repository metadata.")
