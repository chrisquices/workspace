// @description The Instructions section of SKILL.md must contain at least one routing item.

#include "skill_routing.hpp"

namespace workspace {
void require_nonempty_routing_list(const Skills &index, const Report &report) {
    for (const auto &[path, document] : index.documents) {
        if (!document)
            continue;
        const auto &section = document->routing->instructions;
        if (section.heading && section.items.empty())
            finding(report, path, section.heading + 2,
                    "Add a routing bullet linking to references/instructions.md.");
    }
}
}
