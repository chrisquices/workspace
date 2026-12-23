// @description Each local prerequisite in SKILL.md must match a regular file with the exact path and case.

#include "skill_routing.hpp"

namespace workspace {
void require_existing_prerequisite_files(const Skills &index, const Report &report) {
    for (const auto &[path, document] : index.documents) {
        if (!document)
            continue;
        for (const auto &item : document->routing->docs.items)
            for (const auto &target : item.targets)
                if (auto file = referencePath(target); file && !referenceExists(path.parent_path(), *file))
                    finding(report, path, item.number,
                            "Restore the prerequisite or correct its path and case: " + target);
    }
}
}
