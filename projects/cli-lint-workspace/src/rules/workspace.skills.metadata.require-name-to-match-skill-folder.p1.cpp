// @description The name on line 2 of SKILL.md must match the skill folder name exactly.

#include "skill_directories.hpp"

namespace workspace {
void require_name_to_match_skill_folder(const Skills &index, const Report &report) {
    for (const auto &[path, doc] : index.documents)
        if (doc && (doc->name && !doc->name->empty() && *doc->name != path.parent_path().filename().string()))
            report(path, "Set line 2 to 'name: " + path.parent_path().filename().string() +
                             "' to match the skill folder.");
}
}
