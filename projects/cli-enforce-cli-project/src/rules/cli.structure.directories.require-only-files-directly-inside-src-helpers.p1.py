# @description Only files may sit directly inside src/helpers.

from helpers.match_directory_entries import check_src_folder


def check(root):
    def allowed(entry):
        return entry.is_file(follow_symlinks=False)

    check_src_folder(root, "helpers", allowed)
