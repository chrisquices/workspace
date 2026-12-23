// @description Only real skill directories may sit directly inside the workspace skills folder.

#include "skill_directories.hpp"

namespace workspace {
void ban_nondirectories_directly_inside_skills(const Skills &index, const Report &report) {
    for (const auto &[name, type] : index.children)
        if (type != fs::file_type::directory)
            report(index.root / name, "Move this entry outside skills or replace it with a real skill directory.");
}
}
