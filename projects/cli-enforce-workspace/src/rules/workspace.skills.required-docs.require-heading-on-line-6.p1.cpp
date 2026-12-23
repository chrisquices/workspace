// @description Line 6 of SKILL.md must be exactly ## Required Docs.

#include "skill_routing.hpp"

namespace workspace {
void require_heading_on_line_6(const Skills &index, const Report &report) {
    for (const auto &[path, document] : index.documents) {
        if (!document)
            continue;
        if (!document->matches(6, docsHeading))
            finding(report, path, 6, "Put ## Required Docs here.");
    }
}
}
