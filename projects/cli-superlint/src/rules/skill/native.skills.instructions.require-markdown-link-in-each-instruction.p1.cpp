// @description Each nonempty Instructions bullet in SKILL.md must include a Markdown link.

#include "skill_routing.hpp"

namespace workspace {
void require_markdown_link_in_each_instruction(const Skills &index, const Report &report) {
    for (const auto &[path, document] : index.documents) {
        if (!document)
            continue;
        for (const auto &item : document->routing->instructions.items)
            if (item.bullet && !item.bullet->empty() && item.links.empty())
                finding(report, path, item.number,
                        "Add a Markdown link such as [Instructions](references/instructions.md).");
    }
}
}
