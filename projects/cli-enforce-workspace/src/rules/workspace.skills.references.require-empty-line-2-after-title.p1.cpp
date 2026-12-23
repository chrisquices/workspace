// @description Leave line 2 of each skill reference document completely empty after its title.
// @autofix

#include "skill_routing.hpp"

namespace workspace {
void require_empty_line_2_after_title(const Skills &index, const Report &report) {
    for (const auto &[root, tree] : index.references) {
        for (const auto &[path, doc] : tree.files) {
            if (!doc)
                continue;
            if (!doc->matches(2, ""))
                finding(report, path, 2, "Leave this line empty and start the body on line 3.");
        }
    }
}
bool fix_require_empty_line_2_after_title(const Path &path) {
    return repairSpacing(path, Spacing::ReferenceTitle);
}
}
