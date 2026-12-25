// @description The workspace root must contain a regular file named exactly TODO.md.

#include "skill_routing.hpp"

namespace workspace {
void require_todo_md_at_workspace_root(const Skills &index, const Report &report) {
    if (!has(index.workspaceEntries, "TODO.md", fs::file_type::regular))
        report(index.root.parent_path() / "TODO.md",
               "Restore the workspace task list as a regular TODO.md file at the root. "
               "Recover existing items from version control before creating a new list.");
}
}
