// @description The workspace root must contain a regular file named exactly .gitignore.

#include "skill_routing.hpp"

namespace workspace {
void require_gitignore_at_workspace_root(const Skills &index, const Report &report) {
    if (!has(index.workspaceEntries, ".gitignore", fs::file_type::regular))
        report(index.root.parent_path() / ".gitignore",
               "Restore the root .gitignore file from version control before staging changes "
               "so local credentials and generated dependencies stay excluded.");
}
}
