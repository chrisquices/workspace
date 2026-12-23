// @description Line 7 of SKILL.md must be completely empty after ## Required Docs.
// @autofix

#include "skill_routing.hpp"

namespace workspace {
void require_empty_line_7(const Skills &index, const Report &report) {
    for (const auto &[path, document] : index.documents) {
        if (!document)
            continue;
        if (!document->matches(7, ""))
            finding(report, path, 7, "Leave this line empty before the prerequisite list.");
    }
}
bool fix_require_empty_line_7(const Path &path) { return repairSpacing(path, Spacing::Docs); }
}
