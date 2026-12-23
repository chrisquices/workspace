// @description Every skill reference document must begin with a single # followed by a space on line 1.

#include "skill_routing.hpp"

namespace workspace {
void require_heading_one_on_line_1(const Skills &index, const Report &report) {
    for (const auto &[root, tree] : index.references) {
        for (const auto &[path, doc] : tree.files) {
            if (!doc)
                continue;
            if (doc->lines.empty() || !doc->lines.front().starts_with("# "))
                finding(report, path, 1, "Start the document with a level-one Markdown title.");
        }
    }
}
}
