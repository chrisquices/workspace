from helpers.paths import Finding, folders


def check(shared):
    for folder in folders(shared):
        if folder.name not in {"docs", "skills", "tooling", "node_modules", "vendor"}:
            yield Finding(folder, "Move this folder under docs/, skills/ or tooling/ as appropriate, "
                          "or move it outside shared/. Only node_modules/ and vendor/ may also appear here.")
