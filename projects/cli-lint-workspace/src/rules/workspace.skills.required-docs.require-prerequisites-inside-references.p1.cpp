// @description Every prerequisite under ## Required Docs in SKILL.md must point inside the same skill’s references folder.

#include "skill_routing.hpp"

namespace workspace {
void require_prerequisites_inside_references(const Skills &index, const Report &report) {
    for (const auto &[path, document] : index.documents) {
        if (!document)
            continue;
        for (const auto &item : document->routing->docs.items)
            for (const auto &target : item.targets)
                if (!referencePath(target))
                    finding(report, path, item.number,
                            "Use a relative path inside references/ for " + target);
    }
}
}
