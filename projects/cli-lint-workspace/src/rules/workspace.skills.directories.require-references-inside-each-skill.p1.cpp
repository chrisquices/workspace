// @description Every skill folder must contain a real references directory beside SKILL.md.

#include "skill_directories.hpp"

namespace workspace {
void require_references_inside_each_skill(const Skills &index, const Report &report) {
    for (const auto &[folder, items] : index.skills)
        if (!has(items, "references", fs::file_type::directory))
            report(folder / "references",
                   "Create references/ beside SKILL.md and link to its guidance from Instructions.");
}
}
