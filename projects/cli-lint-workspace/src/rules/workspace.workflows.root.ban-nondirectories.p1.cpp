// @description Only real directories belong directly under workflows/.

#include "skill_directories.hpp"

namespace workspace {
void workflows_root_ban_nondirectories(const Skills &index, const Report &report) {
    auto root = index.root.parent_path() / "workflows";
    for (const auto &[path, type] : index.workflowEntries)
        if (path.parent_path() == root && type != fs::file_type::directory)
            report(path, "Keep only real workflow directories directly under workflows/.");
}
}
