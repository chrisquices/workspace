from helpers.paths import Finding, descendants, folders, has_folder, is_file


def check(workspace):
    for skill in folders(workspace / "skills"):
        if not has_folder(skill, "references"):
            continue
        for entry in descendants(skill / "references"):
            if is_file(entry) and entry.suffix.lower() != entry.suffix:
                yield Finding(entry, f"Change the reference extension to {entry.suffix.lower()} and update links "
                              "with the exact same capitalization.")
