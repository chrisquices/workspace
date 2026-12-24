// @description Each direct project folder under projects/ must contain a regular .gitignore file.
// @autofix

#include "skill_directories.hpp"
#include <fcntl.h>
#include <unistd.h>

namespace workspace {
void require_gitignore_at_project_root(const Skills &index, const Report &report) {
    if (!has(index.workspaceEntries, "projects", fs::file_type::directory)) return;
    for (const auto &entry : fs::directory_iterator(index.root.parent_path() / "projects")) {
        if (!fs::is_directory(entry.symlink_status())) continue;
        auto path = entry.path() / ".gitignore";
        if (!fs::is_regular_file(fs::symlink_status(path)))
            report(path, "Create a regular .gitignore file in the project root.");
    }
}

bool fix_require_gitignore_at_project_root(const Path &path) {
    int fd = open(path.c_str(), O_WRONLY | O_CREAT | O_EXCL | O_NOFOLLOW, 0644);
    return fd >= 0 && close(fd) == 0;
}
}
