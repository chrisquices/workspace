// @description Only real project directories may sit directly inside projects/.

#include "skill_directories.hpp"

namespace workspace {
void projects_root_ban_nondirectories(const Skills &index, const Report &report) {
    for (const auto &[name, type] : index.projectEntries)
        if (type != fs::file_type::directory)
            report(index.root.parent_path() / "projects" / name, "Keep only project directories directly under projects/.");
}
}
