// @description Local links in skill reference documents must resolve to an existing file or directory with exact path capitalization.

#include "skill_routing.hpp"

namespace workspace {
void require_existing_local_reference_targets(const Skills &index, const Report &report) {
    for (const auto &[root, tree] : index.references)
        for (const auto &[path, doc] : tree.files) {
            if (!doc)
                continue;
            for (const auto &link : doc->links) {
                if (!link.local)
                    continue;
                auto relative = resolveLocal(path.lexically_relative(root), *link.local);
                if (!relative || relative->empty())
                    continue;
                if (!has(tree.entries, *relative, fs::file_type::regular) &&
                    !has(tree.entries, *relative, fs::file_type::directory))
                    finding(report, path, link.number,
                            "Correct the path or restore the missing file or folder: " + link.target);
            }
        }
}
}
