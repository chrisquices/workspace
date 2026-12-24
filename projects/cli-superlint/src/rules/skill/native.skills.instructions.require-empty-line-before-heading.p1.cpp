// @description Leave a completely empty line immediately before ## Instructions in SKILL.md.
// @autofix

#include "skill_routing.hpp"

namespace workspace {
void require_empty_line_before_heading(const Skills &index, const Report &report) {
    for (const auto &[path, document] : index.documents) {
        if (!document)
            continue;
        auto n = document->routing->instructions.heading;
        if (n > 1 && !document->matches(n - 1, ""))
            finding(report, path, n - 1, "Leave this line empty before ## Instructions.");
    }
}
bool fix_require_empty_line_before_heading(const Path &path) {
    return repairSpacing(path, Spacing::BeforeInstructions);
}
}
