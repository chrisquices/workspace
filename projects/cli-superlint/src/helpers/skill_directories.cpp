#include "skill_directories.hpp"

namespace workspace {
struct Inventory {
    std::map<Path, Entries> cache;

    const Entries &entries(const Path &folder) {
        auto [it, added] = cache.try_emplace(folder);
        auto &result = it->second;
        if (!added)
            return result;
        for (const auto &item : fs::directory_iterator(folder)) {
            auto name = item.path().filename();
            auto type = item.symlink_status().type();
            if (name != ".DS_Store" || type != fs::file_type::regular)
                result.emplace(name, type);
        }
        return result;
    }

    void naming(const Path &folder, Skills &index, bool root = false) {
        const auto &items = entries(folder);
        if (items.size() > 1 && has(items, ".gitkeep", fs::file_type::regular))
            index.redundantMarkers.push_back(folder / ".gitkeep");
        if (folder == index.root.parent_path() / "projects") {
            index.projectEntries = items;
            return;
        }
        auto relative = folder.lexically_relative(index.root.parent_path());
        bool workflow = !root && *relative.begin() == "workflows";
        if (workflow && relative.parent_path() == "workflows")
            index.workflows.emplace(folder, readWorkflow(folder, items));
        for (const auto &[name, type] : items) {
            auto path = folder / name;
            if (workflow)
                index.workflowEntries.emplace(path, type);
            if (!root && type == fs::file_type::regular)
                index.files.push_back(path);
            if (type != fs::file_type::directory || name == ".git" || name == "vendor" || name == "node_modules")
                continue;
            index.directories.push_back(path);
            if (!root || name == "docs" || name == "workflows" || name == "projects")
                naming(path, index);
        }
    }

    void collect(const Path &root, const Path &folder, Documents &files, Entries &tree, DocumentKind kind) {
        for (const auto &[name, type] : entries(folder)) {
            auto path = folder / name;
            tree.emplace(path.lexically_relative(root), type);
            if (type == fs::file_type::directory)
                collect(root, path, files, tree, kind);
            else if (type == fs::file_type::regular && (kind == DocumentKind::Reference || name.extension() == ".md"))
                files.emplace(path, readSkillDocument(path, kind));
        }
    }
};

Skills::Skills(const Path &target, bool workspaceRoot)
    : root(workspaceRoot ? target / "skills" : target.parent_path()) {
    Inventory inventory;
    if (workspaceRoot) {
        const auto &workspace = target;
        workspaceEntries = inventory.entries(workspace);
        inventory.naming(workspace, *this, true);
        for (auto name : {"composer.json", "composer.lock", "package.json", "package-lock.json"})
            if (has(workspaceEntries, name, fs::file_type::regular))
                manifests.emplace(workspace / name, readManifest(workspace / name));
        for (auto name : {"AGENTS.md", "README.md", "TODO.md"})
            if (has(workspaceEntries, name, fs::file_type::regular))
                markdown.emplace(workspace / name, readSkillDocument(workspace / name, DocumentKind::Markdown));
        if (has(workspaceEntries, "docs", fs::file_type::directory))
            inventory.collect(workspace / "docs", workspace / "docs", markdown, docsEntries, DocumentKind::Markdown);
        present = has(workspaceEntries, "skills", fs::file_type::directory);
        if (present) children = inventory.entries(root);
        children.erase(".git");
        return;
    }
    workspaceEntries = inventory.entries(root.parent_path());
    present = true;
    children.emplace(target.filename(), fs::file_type::directory);
    directories.push_back(target);
    inventory.naming(target, *this);
    for (const auto &[name, type] : children) {
        if (type != fs::file_type::directory)
            continue;
        auto folder = root / name;
        auto &items = skills.emplace(folder, inventory.entries(folder)).first->second;
        if (has(items, "SKILL.md", fs::file_type::regular))
            documents.emplace(folder / "SKILL.md",
                              readSkillDocument(folder / "SKILL.md", DocumentKind::Router));
        if (has(items, "agents", fs::file_type::directory)) {
            auto dir = folder / "agents";
            auto &files = agents.emplace(dir, inventory.entries(dir)).first->second;
            if (has(files, "openai.yaml", fs::file_type::regular)) {
                auto path = dir / "openai.yaml";
                interfaces.emplace(path, readSkillDocument(path, DocumentKind::Interface));
            }
        }
        if (has(items, "references", fs::file_type::directory)) {
            auto dir = folder / "references";
            auto &tree = references[dir];
            inventory.collect(dir, dir, tree.files, tree.entries, DocumentKind::Reference);
        }
    }
}
}

namespace workspace {
bool localTargetExists(const Skills &index, const Path &target) {
    auto base = index.root.parent_path();
    for (const auto &part : target) {
        auto type = fs::file_type::not_found;
        if (base == index.root.parent_path()) {
            auto entry = index.workspaceEntries.find(part);
            if (entry != index.workspaceEntries.end())
                type = entry->second;
        } else {
            for (const auto &entry : fs::directory_iterator(base))
                if (entry.path().filename() == part && part != ".DS_Store") {
                    type = entry.symlink_status().type();
                    break;
                }
        }
        base /= part;
        if (type != fs::file_type::directory)
            return type == fs::file_type::regular && base == index.root.parent_path() / target;
    }
    return true;
}
}
