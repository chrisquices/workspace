// @description Only src, dist, .git and .github folders are allowed at the project root.

#include "project.hpp"

namespace cli {
void ban_unexpected_folders_at_project_root(Project &p) {
    const Names allowed = {"src", "dist", ".git", ".github"};
    for (auto &f : p.files)
        if (f.directory && Path(f.path).parent_path().empty() && !allowed.contains(f.path))
            p.fail("Unexpected folder.", f.path);
}
}
