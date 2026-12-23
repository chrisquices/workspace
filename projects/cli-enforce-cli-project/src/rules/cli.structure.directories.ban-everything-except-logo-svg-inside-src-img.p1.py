# @description The only entry allowed in src/img is the file logo.svg.

from helpers.match_directory_entries import check_src_folder


def check(root):
    def allowed(entry):
        return entry.name == "logo.svg" and entry.is_file(follow_symlinks=False)

    check_src_folder(root, "img", allowed)
