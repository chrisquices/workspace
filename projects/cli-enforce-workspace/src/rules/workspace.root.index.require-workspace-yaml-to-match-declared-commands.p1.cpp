// @description Keep workspace.yaml in sync with project contracts, skill descriptions and workflow commands.
// @autofix

#include "workspace_index.hpp"

namespace workspace {
void require_workspace_yaml_to_match_declared_commands(const Skills &index, const Report &report) {
    auto file = index.root.parent_path() / "workspace.yaml";
    if (has(index.workspaceEntries, "workspace.yaml", fs::file_type::regular) && !refreshIndex(file, true))
        report(file, "Regenerate the outdated workspace index.");
}
bool fix_require_workspace_yaml_to_match_declared_commands(const Path &file) { return refreshIndex(file); }
}
