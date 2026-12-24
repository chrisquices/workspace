// @description Only ## Required Docs and ## Instructions are allowed as headings in SKILL.md, including inside lists and blockquotes.

#include "skill_routing.hpp"

namespace workspace {
void ban_headings_other_than_required_docs_and_instructions(const Skills &index, const Report &report) {
    for (const auto &[path, document] : index.documents) {
        if (!document)
            continue;
        for (auto n : document->routing->unexpected)
            finding(report, path, n, "Move this heading and its guidance into references/.");
    }
}
}
