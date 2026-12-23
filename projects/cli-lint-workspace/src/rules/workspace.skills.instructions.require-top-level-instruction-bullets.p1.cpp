// @description Each nonempty line under ## Instructions in SKILL.md must be a top-level bullet.

#include "skill_routing.hpp"

namespace workspace {
void require_top_level_instruction_bullets(const Skills &index, const Report &report) {
    for (const auto &[path, document] : index.documents) {
        if (!document)
            continue;
        for (const auto &item : document->routing->instructions.items)
            if (!item.bullet)
                finding(report, path, item.number, "Use a top-level bullet under ## Instructions.");
    }
}
}
