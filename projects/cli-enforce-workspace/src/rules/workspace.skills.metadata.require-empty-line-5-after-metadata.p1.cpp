// @description Line 5 of SKILL.md must be completely empty after the closing metadata delimiter.
// @autofix

#include "skill_directories.hpp"

namespace workspace {
void require_empty_line_5_after_metadata(const Skills &index, const Report &report) {
    for (const auto &[path, doc] : index.documents)
        if (doc && (!doc->matches(5, "")))
            report(path, "Leave line 5 empty without spaces or tabs.");
}
}
