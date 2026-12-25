// @description package.json requires package-lock.json at the workspace root.

#include "skill_directories.hpp"

namespace workspace {
void manifests_npm_require_lockfile(const Skills &index, const Report &report) {
    if (has(index.workspaceEntries, "package.json", fs::file_type::regular) &&
        !has(index.workspaceEntries, "package-lock.json", fs::file_type::regular))
        report(index.root.parent_path() / "package-lock.json", "Restore package-lock.json for package.json.");
}
}
