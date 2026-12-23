// @description The name on line 2 of SKILL.md must have a nonempty value on that same line.

#include "skill_directories.hpp"

namespace workspace {
void require_nonempty_name_on_line_2(const Skills &index, const Report &report) {
    for (const auto &[path, doc] : index.documents)
        if (doc && (doc->name && doc->name->empty()))
            report(path, "Write a nonempty name on line 2 and close any quotes on that line.");
}
}
