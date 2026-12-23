// @description composer.json requires composer.lock at the workspace root.

#include "skill_directories.hpp"

namespace workspace {
void manifests_composer_require_lockfile(const Skills &index, const Report &report) {
    if (has(index.workspaceEntries, "composer.json", fs::file_type::regular) &&
        !has(index.workspaceEntries, "composer.lock", fs::file_type::regular))
        report(index.root.parent_path() / "composer.lock", "Restore composer.lock for composer.json.");
}
}
