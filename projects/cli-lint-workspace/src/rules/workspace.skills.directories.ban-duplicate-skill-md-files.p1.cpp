// @description A skill containing SKILL.md must not also contain a case variant of that filename.

#include "skill_directories.hpp"

namespace workspace {
void ban_duplicate_skill_md_files(const Skills &index, const Report &report) {
    for (const auto &[folder, items] : index.skills) {
        if (!has(items, "SKILL.md", fs::file_type::regular))
            continue;
        for (const auto &[name, type] : items)
            if (name != "SKILL.md" && isSkillFilename(name))
                report(folder / name, "Merge any unique instructions into SKILL.md and remove the duplicate.");
    }
}
}
