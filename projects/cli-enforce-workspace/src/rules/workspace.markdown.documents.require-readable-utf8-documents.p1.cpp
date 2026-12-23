// @description Read AGENTS.md, README.md, TODO.md, Markdown files under docs and all skill reference files as UTF-8.

#include "skill_routing.hpp"

namespace workspace {
void require_readable_utf8_documents(const Skills &index, const Report &report) {
    auto check = [&](const Documents &files) {
        for (const auto &[path, doc] : files)
            if (!doc)
                report(path, "Check file permissions and save this document as UTF-8.");
    };
    check(index.markdown);
    for (const auto &[root, tree] : index.references)
        check(tree.files);
}
}
