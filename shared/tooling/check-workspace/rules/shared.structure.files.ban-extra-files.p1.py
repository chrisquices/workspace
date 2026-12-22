from helpers.manifests import FILES
from helpers.paths import Finding, entries, is_folder


def check(shared):
    for path in entries(shared):
        if not is_folder(path) and path.name not in FILES:
            yield Finding(path, f"Only {', '.join(FILES)} may be files directly under shared/. "
                          "Move this entry into its owning folder or outside shared/ and update any references.")
