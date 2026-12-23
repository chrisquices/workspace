// @description Only references and agents may be direct subfolders of a skill folder.

#include "skill_directories.hpp"

namespace workspace {
void ban_unexpected_folders_at_skill_root(const Skills &index, const Report &report) {
    for (const auto &[folder, items] : index.skills)
        for (const auto &[name, type] : items)
            if (type == fs::file_type::directory && name != "references" && name != "agents")
                report(folder / name, "Move guidance to references/ and keep unrelated folders outside the skill.");
}
}
