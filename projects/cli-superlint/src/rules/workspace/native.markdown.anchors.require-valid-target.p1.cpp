// @description Local Markdown anchors must match headings or explicit HTML anchors.

#include "skill_routing.hpp"

namespace workspace {
void markdown_anchors_require_valid_target(const Skills &index, const Report &report) {
    auto workspace = index.root.parent_path();
    std::map<Path, const SkillDocument *> anchorIndex;
    auto add = [&](const Documents &files) {
        for (const auto &[path, doc] : files)
            if (doc && path.extension() == ".md")
                anchorIndex.emplace(path, &*doc);
    };
    add(index.markdown);
    add(index.documents);
    for (const auto &[base, tree] : index.references)
        add(tree.files);

    auto check = [&](const Path &base, const Path &path, const SkillDocument &doc) {
        for (const auto &link : doc.anchorLinks) {
            auto target = path;
            if (link.local) {
                auto relative = resolveLocal(path.lexically_relative(base), *link.local);
                if (!relative)
                    continue;
                target = base / *relative;
            }
            auto found = anchorIndex.find(target);
            if (found != anchorIndex.end() && !found->second->anchors.contains(link.target))
                finding(report, path, link.number, "Anchor #" + link.target + " does not exist in " +
                        target.lexically_relative(workspace).string() + ".");
        }
    };
    for (const auto &[path, doc] : index.markdown)
        if (doc && !index.isDocumentation(path))
            check(workspace, path, *doc);
    for (const auto &[path, doc] : index.documents)
        if (doc)
            check(path.parent_path(), path, *doc);
    for (const auto &[base, tree] : index.references)
        for (const auto &[path, doc] : tree.files)
            if (doc && path.extension() == ".md")
                check(base, path, *doc);
}
}
