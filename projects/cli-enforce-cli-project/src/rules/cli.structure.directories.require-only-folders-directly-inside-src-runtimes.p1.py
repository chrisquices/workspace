# @description Only folders may sit directly inside src/runtimes.

from helpers.match_directory_entries import check_src_folder


def check(root):
    def allowed(entry):
        return entry.is_dir(follow_symlinks=False)

    check_src_folder(root, "runtimes", allowed)
