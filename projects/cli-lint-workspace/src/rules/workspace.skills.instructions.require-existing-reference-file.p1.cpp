// @description Each local Instructions link in SKILL.md must match an existing regular file with exact filename casing.

#include "skill_routing.hpp"

namespace workspace {
void require_existing_reference_file(const Skills &index, const Report &report) {
    for (const auto &[path, document] : index.documents) {
        if (!document)
            continue;
        for (const auto &item : document->routing->instructions.items)
            for (const auto &target : item.links)
                if (auto file = referencePath(target); file && !referenceExists(path.parent_path(), *file))
                    finding(report, path, item.number,
                            "Correct the path or restore the referenced file: " + target);
    }
}
}
