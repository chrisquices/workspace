// @description The title on line 1 of a skill reference document must match its filename with hyphens replaced by spaces and each word capitalized.

#include "skill_routing.hpp"

namespace workspace {
void require_title_to_match_filename(const Skills &index, const Report &report) {
    for (const auto &[root, tree] : index.references) {
        for (const auto &[path, doc] : tree.files) {
            if (!doc)
                continue;
            if (!doc->lines.empty() && doc->lines.front().starts_with("# ")) {
                auto expected = "# " + referenceTitle(path);
                if (!doc->matches(1, expected))
                    finding(report, path, 1, "Set the title to " + expected);
            }
        }
    }
}
}
