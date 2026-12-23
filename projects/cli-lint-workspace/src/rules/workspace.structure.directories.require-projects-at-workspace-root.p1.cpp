// @description The workspace root must contain a real directory named projects.
// @autofix

#include "skill_directories.hpp"

namespace workspace {
void require_projects_at_workspace_root(const Skills &index, const Report &report) {
    if (!has(index.workspaceEntries, "projects", fs::file_type::directory))
        report(index.root.parent_path() / "projects",
               "Create a real projects/ directory at the workspace root. "
               "Use the exact lowercase name so project discovery can find it.");
}

bool fix_require_projects_at_workspace_root(const Path &path) {
    std::error_code error;
    return fs::symlink_status(path, error).type() == fs::file_type::not_found &&
           fs::create_directory(path, error);
}
}
