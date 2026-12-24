// @description All targets in a linked Instructions bullet in SKILL.md must stay inside the skill’s references folder.

#include "skill_routing.hpp"

namespace workspace {
void require_instruction_links_inside_references(const Skills &index, const Report &report) {
    for (const auto &[path, document] : index.documents) {
        if (!document)
            continue;
        for (const auto &item : document->routing->instructions.items) {
            if (!item.bullet || item.links.empty())
                continue;
            for (const auto &target : item.targets)
                if (!referencePath(target))
                    finding(report, path, item.number, "Keep this target inside references/: " + target);
        }
    }
}
}
