// @description Each bullet under ## Instructions in SKILL.md must contain text.

#include "skill_routing.hpp"

namespace workspace {
void ban_empty_instruction_bullets(const Skills &index, const Report &report) {
    for (const auto &[path, document] : index.documents) {
        if (!document)
            continue;
        for (const auto &item : document->routing->instructions.items)
            if (item.bullet && item.bullet->empty())
                finding(report, path, item.number, "Fill in or remove this empty instruction bullet.");
    }
}
}
