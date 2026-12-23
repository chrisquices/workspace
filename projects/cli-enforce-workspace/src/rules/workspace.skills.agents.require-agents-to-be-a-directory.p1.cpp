// @description If an entry named agents exists at the skill root, it must be a real directory.

#include "skill_directories.hpp"

namespace workspace {
void require_agents_to_be_a_directory(const Skills &index, const Report &report) {
    for (const auto &[folder, items] : index.skills)
        if (items.contains("agents") && !has(items, "agents", fs::file_type::directory))
            report(folder / "agents",
                   "Use a real agents/ directory or omit it when the skill has no interface metadata.");
}
}
