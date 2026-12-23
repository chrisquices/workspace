// @description The workspace root must contain a real directory named workflows.
// @autofix

#include "skill_directories.hpp"

namespace workspace {
void require_workflows_at_workspace_root(const Skills &index, const Report &report) {
    if (!has(index.workspaceEntries, "workflows", fs::file_type::directory))
        report(index.root.parent_path() / "workflows",
               "Create a real workflows/ directory at the workspace root. "
               "Use the exact lowercase name.");
}

bool fix_require_workflows_at_workspace_root(const Path &path) {
    std::error_code error;
    return fs::symlink_status(path, error).type() == fs::file_type::not_found &&
           fs::create_directory(path, error);
}
}
