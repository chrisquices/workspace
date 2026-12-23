#include "skill_directories.hpp"

namespace workspace {
static Entries entries(const Path &folder) {
    Entries result;
    for (const auto &item : fs::directory_iterator(folder)) {
        auto name = item.path().filename();
        auto type = item.symlink_status().type();
        if (name != ".DS_Store" || type != fs::file_type::regular)
            result.emplace(name, type);
    }
    return result;
}

static void collect(const Path &root, const Path &folder, Documents &files, Entries *tree = nullptr) {
    for (const auto &[name, type] : entries(folder)) {
        auto path = folder / name;
        if (tree)
            tree->emplace(path.lexically_relative(root), type);
        if (type == fs::file_type::directory)
            collect(root, path, files, tree);
        else if (type == fs::file_type::regular && (tree || name.extension() == ".md"))
            files.emplace(path,
                          readSkillDocument(path, tree ? DocumentKind::Reference : DocumentKind::Markdown));
    }
}

Skills::Skills(const Path &workspace) : root(workspace / "skills") {
    workspaceEntries = entries(workspace);
    for (auto name : {"AGENTS.md", "README.md", "TODO.md"})
        if (has(workspaceEntries, name, fs::file_type::regular))
            markdown.emplace(workspace / name, readSkillDocument(workspace / name, DocumentKind::Markdown));
    if (has(workspaceEntries, "docs", fs::file_type::directory))
        collect(workspace / "docs", workspace / "docs", markdown);
    present = has(workspaceEntries, "skills", fs::file_type::directory);
    if (!present)
        return;
    children = entries(root);
    children.erase(".git");
    for (const auto &[name, type] : children) {
        if (type != fs::file_type::directory)
            continue;
        auto folder = root / name;
        auto &items = skills.emplace(folder, entries(folder)).first->second;
        if (has(items, "SKILL.md", fs::file_type::regular))
            documents.emplace(folder / "SKILL.md",
                              readSkillDocument(folder / "SKILL.md", DocumentKind::Router));
        if (has(items, "agents", fs::file_type::directory)) {
            auto dir = folder / "agents";
            auto &files = agents.emplace(dir, entries(dir)).first->second;
            if (has(files, "openai.yaml", fs::file_type::regular)) {
                auto path = dir / "openai.yaml";
                interfaces.emplace(path, readSkillDocument(path, DocumentKind::Interface));
            }
        }
        if (has(items, "references", fs::file_type::directory)) {
            auto dir = folder / "references";
            auto &tree = references[dir];
            collect(dir, dir, tree.files, &tree.entries);
        }
    }
}
}
