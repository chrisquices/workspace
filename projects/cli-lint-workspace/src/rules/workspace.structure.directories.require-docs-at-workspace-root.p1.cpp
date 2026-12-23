// @description The workspace root must contain a real directory named docs.
// @autofix

#include "skill_directories.hpp"

namespace workspace {
void require_docs_at_workspace_root(const Skills &index, const Report &report) {
    if (!has(index.workspaceEntries, "docs", fs::file_type::directory))
        report(index.root.parent_path() / "docs",
               "Create a real docs/ directory at the workspace root. "
               "Keep the workspace documentation and local guidance here.");
}

bool fix_require_docs_at_workspace_root(const Path &path) {
    std::error_code error;
    return fs::symlink_status(path, error).type() == fs::file_type::not_found &&
           fs::create_directory(path, error);
}
}
