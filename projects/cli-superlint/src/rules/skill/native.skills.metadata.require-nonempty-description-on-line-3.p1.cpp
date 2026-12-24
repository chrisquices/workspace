// @description The description on line 3 of SKILL.md must have a nonempty value on that same line.

#include "skill_directories.hpp"

namespace workspace {
void require_nonempty_description_on_line_3(const Skills &index, const Report &report) {
    for (const auto &[path, doc] : index.documents)
        if (doc && (doc->description && doc->description->empty()))
            report(path, "Write a nonempty description on line 3 and close any quotes on that line.");
}
}
