// @description Every skill folder must contain a regular file named exactly SKILL.md.

#include "skill_directories.hpp"

namespace workspace {
void require_skill_md_at_skill_root(const Skills &index, const Report &report) {
    for (const auto &[folder, items] : index.skills)
        if (!has(items, "SKILL.md", fs::file_type::regular))
            report(folder / "SKILL.md", "Create SKILL.md with uppercase SKILL and lowercase .md.");
}
}
