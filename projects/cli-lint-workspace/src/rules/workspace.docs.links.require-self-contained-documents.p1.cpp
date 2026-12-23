// @description Documents in docs/ must contain no links, images or reference definitions.

#include "skill_routing.hpp"

namespace workspace {
void docs_links_require_self_contained_documents(const Skills &index, const Report &report) {
    for (const auto &[path, doc] : index.markdown)
        if (index.isDocumentation(path) && doc)
            for (auto number : doc->navigation)
                finding(report, path, number, "Replace the link, image or reference definition with an explanation.");
}
}
