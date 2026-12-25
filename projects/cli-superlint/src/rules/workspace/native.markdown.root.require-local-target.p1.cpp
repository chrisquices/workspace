// @description Local links in root Markdown must resolve with exact capitalization.

#include "skill_routing.hpp"

namespace workspace {
void markdown_root_require_local_target(const Skills &index, const Report &report) {
    for (const auto &[path, doc] : index.markdown) {
        if (!doc || index.isDocumentation(path))
            continue;
        for (const auto &link : doc->links) {
            if (!link.local)
                continue;
            auto target = resolveLocal(path.filename(), *link.local);
            if (target && !localTargetExists(index, *target))
                finding(report, path, link.number, "Correct the path or restore the missing target: " + link.target);
        }
    }
}
}
