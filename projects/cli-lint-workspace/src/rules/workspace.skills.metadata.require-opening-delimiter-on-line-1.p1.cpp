// @description Line 1 of SKILL.md must contain exactly --- as the opening metadata delimiter.

#include "skill_directories.hpp"

namespace workspace {
void require_opening_delimiter_on_line_1(const Skills &index, const Report &report) {
    for (const auto &[path, doc] : index.documents)
        if (doc && (!doc->matches(1, "---")))
            report(path, "Put exactly --- on line 1 without spaces or any other characters.");
}
}
