// @description Every SKILL.md must contain the exact heading ## Instructions.

#include "skill_routing.hpp"

namespace workspace {
void require_instructions_heading(const Skills &index, const Report &report) {
    for (const auto &[path, document] : index.documents) {
        if (!document)
            continue;
        if (!document->routing->instructions.heading) {
            const auto &docs = document->routing->docs.items;
            finding(report, path, (docs.empty() ? 8 : docs.back().number) + 2,
                    "Add ## Instructions after the Required Docs list.");
        }
    }
}
}
