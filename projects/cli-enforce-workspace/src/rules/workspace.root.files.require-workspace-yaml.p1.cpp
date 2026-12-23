// @description The workspace root must contain a regular workspace.yaml file.
// @autofix

#include "workspace_index.hpp"

namespace workspace {
void require_workspace_yaml(const Skills &index, const Report &report) {
    if (!has(index.workspaceEntries, "workspace.yaml", fs::file_type::regular))
        report(index.root.parent_path() / "workspace.yaml", "Generate the missing workspace index.");
}
bool fix_require_workspace_yaml(const Path &file) { return refreshIndex(file); }
}
