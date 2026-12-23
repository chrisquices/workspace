// @description SKILL.md is the only file allowed directly inside each skill folder.

#include "skill_directories.hpp"

namespace workspace {
void ban_files_other_than_skill_md_at_skill_root(const Skills &index, const Report &report) {
    for (const auto &[folder, items] : index.skills)
        for (const auto &[name, type] : items)
            if (type == fs::file_type::regular && !isSkillFilename(name))
                report(folder / name, "Move guidance to references/ or interface metadata to agents/openai.yaml.");
}
}
