// @description SKILL.md may contain each of ## Required Docs and ## Instructions only once.

#include "skill_routing.hpp"

namespace workspace {
void ban_duplicate_headings(const Skills &index, const Report &report) {
    for (const auto &[path, document] : index.documents) {
        if (!document)
            continue;
        for (auto n : document->routing->repeated)
            finding(report, path, n,
                    "Merge this repeated section into the first " + document->lines[n - 1] + " section.");
    }
}
}
