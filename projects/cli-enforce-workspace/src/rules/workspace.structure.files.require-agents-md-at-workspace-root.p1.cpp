// @description The workspace root must contain a regular file named exactly AGENTS.md.

#include "skill_routing.hpp"

namespace workspace {
void require_agents_md_at_workspace_root(const Skills &index, const Report &report) {
    if (!has(index.workspaceEntries, "AGENTS.md", fs::file_type::regular))
        report(index.root.parent_path() / "AGENTS.md",
               "Restore AGENTS.md at the workspace root with this exact capitalization.");
}
}
