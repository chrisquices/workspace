// @description Only approved folders may appear at the workspace root.

#include "skill_directories.hpp"
#include <set>

namespace workspace {
void ban_unexpected_folders_at_workspace_root(const Skills &index, const Report &report) {
    static const std::set<Path> allowed = {
        "projects", "skills", "workflows", "docs", ".git", ".github", ".githooks", ".idea", "node_modules", "vendor"
    };
    for (const auto &[name, type] : index.workspaceEntries) {
        if (type == fs::file_type::directory && !allowed.contains(name))
            report(index.root.parent_path() / name, "Unexpected folder at the workspace root.");
    }
}
}
