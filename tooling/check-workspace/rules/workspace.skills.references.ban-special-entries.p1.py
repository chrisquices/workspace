from helpers.paths import Finding, descendants, folders, has_folder, is_file, is_folder


def check(workspace):
    for skill in folders(workspace / "skills"):
        if not has_folder(skill, "references"):
            continue
        for entry in descendants(skill / "references"):
            if not is_folder(entry) and not is_file(entry):
                yield Finding(entry, "Use an actual reference file or directory here. Remove the link or special entry "
                              "and keep the guidance inside this skill so the router is portable.")
