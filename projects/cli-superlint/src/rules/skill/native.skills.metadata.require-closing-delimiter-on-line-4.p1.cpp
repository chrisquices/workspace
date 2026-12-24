// @description Line 4 of SKILL.md must contain exactly --- as the closing metadata delimiter.

#include "skill_directories.hpp"

namespace workspace {
void require_closing_delimiter_on_line_4(const Skills &index, const Report &report) {
    for (const auto &[path, doc] : index.documents)
        if (doc && (!doc->matches(4, "---")))
            report(path, "Put exactly --- on line 4 without spaces or any other characters.");
}
}
