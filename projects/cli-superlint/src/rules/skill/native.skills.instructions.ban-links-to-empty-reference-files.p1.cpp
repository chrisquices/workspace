// @description Instructions in SKILL.md must not link to empty files or whitespace-only Markdown files.

#include "skill_routing.hpp"

namespace workspace {
void ban_links_to_empty_reference_files(const Skills &index, const Report &report) {
    for (const auto &[path, document] : index.documents) {
        if (!document)
            continue;
        for (const auto &item : document->routing->instructions.items)
            for (const auto &target : item.links)
                if (auto file = referencePath(target); file && referenceExists(path.parent_path(), *file) &&
                                                       emptyReference(path.parent_path() / *file))
                    finding(report, path, item.number, "Add guidance to the empty reference: " + target);
    }
}
}
