// @description Only approved regular files may appear at the workspace root alongside folders.

#include "skill_directories.hpp"
#include <set>

namespace workspace {
void ban_unexpected_files_at_workspace_root(const Skills &index, const Report &report) {
    static const std::set<Path> allowed = {
        ".deptrac.cache", ".gitignore", "AGENTS.md", "README.md", "TODO.md", "workspace.yaml",
        "composer.json", "composer.lock", "package.json", "package-lock.json"
    };
    for (const auto &[name, type] : index.workspaceEntries) {
        if (type == fs::file_type::directory) continue;
        if (type != fs::file_type::regular || !allowed.contains(name))
            report(index.root.parent_path() / name, "Unexpected file at the workspace root.");
    }
}
}
