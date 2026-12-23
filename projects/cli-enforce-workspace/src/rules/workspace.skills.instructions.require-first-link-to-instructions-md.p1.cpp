// @description The first link in the first Instructions item in SKILL.md must point to references/instructions.md.

#include "skill_routing.hpp"

namespace workspace {
void require_first_link_to_instructions_md(const Skills &index, const Report &report) {
    for (const auto &[path, document] : index.documents) {
        if (!document)
            continue;
        const auto &items = document->routing->instructions.items;
        if (!items.empty() && !items.front().links.empty() &&
            referencePath(items.front().links.front()) != Path("references/instructions.md"))
            finding(report, path, items.front().number, "Link to references/instructions.md first.");
    }
}
}
