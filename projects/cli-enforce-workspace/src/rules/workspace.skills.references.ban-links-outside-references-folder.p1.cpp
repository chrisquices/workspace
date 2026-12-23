// @description Links in skill reference documents must stay inside that skill’s references folder. Same-document anchors are allowed.

#include "skill_routing.hpp"

namespace workspace {
void ban_links_outside_references_folder(const Skills &index, const Report &report) {
    for (const auto &[root, tree] : index.references) {
        for (const auto &[path, doc] : tree.files) {
            if (!doc)
                continue;
            for (const auto &link : doc->links) {
                if (link.target.starts_with("#"))
                    continue;
                if (!link.local || !resolveLocal(path.lexically_relative(root), *link.local))
                    finding(report, path, link.number,
                            "Keep the link inside this skill’s references folder: " + link.target);
            }
        }
    }
}
}
