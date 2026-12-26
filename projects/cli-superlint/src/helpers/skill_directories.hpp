#pragma once

#include <filesystem>
#include <functional>
#include <map>
#include <memory>
#include <optional>
#include <set>
#include <string>
#include <vector>

namespace workspace {
namespace fs = std::filesystem;
using Path = fs::path;
using Entries = std::map<Path, fs::file_type>;
using Report = std::function<void(const Path &, const std::string &)>;

struct DocumentLink {
    size_t number;
    std::string target;
    std::optional<Path> local;
};
struct Routing;
struct Manifest {
    std::string error;
    bool object = false;
    std::set<std::string> duplicates;
};
Manifest readManifest(const Path &path);

struct SkillDocument {
    std::set<size_t> navigation;
    std::set<std::string> anchors;
    std::vector<DocumentLink> anchorLinks;
    bool hasContent() const;
    bool hasTitle() const;
    std::vector<std::string> lines;
    std::optional<std::string> name, description;
    std::shared_ptr<const Routing> routing;

    std::vector<DocumentLink> links;
    std::optional<std::string> interfaceField(size_t number, const std::string &key) const;
    bool matches(size_t number, const std::string &expected) const {
        return number && number <= lines.size() && lines[number - 1] == expected;
    }
};

enum class DocumentKind { Router, Interface, Reference, Markdown };
std::optional<SkillDocument> readSkillDocument(const Path &path, DocumentKind kind);
using Documents = std::map<Path, std::optional<SkillDocument>>;
std::string lowercase(const std::string &value);
std::string referenceTitle(const Path &file);
bool fix_require_empty_line_5_after_metadata(const Path &path);

struct WorkflowCommand {
    std::string name, script;
};
struct Workflow {
    std::vector<WorkflowCommand> commands;
    std::map<Path, std::string> errors;
};
bool workflowConfig(const Path &path);
Workflow readWorkflow(const Path &folder, const Entries &entries);
bool kebabCase(const std::string &text);

struct Skills {
    Path root;
    bool present = false;
    Entries children;
    std::map<Path, Entries> skills;
    std::map<Path, Entries> agents;

    Documents documents, interfaces, markdown;
    Entries workspaceEntries, docsEntries, projectEntries;
    std::map<Path, Manifest> manifests;
    std::vector<Path> directories, files, redundantMarkers;
    Entries workflowEntries;
    std::map<Path, Workflow> workflows;
    bool isDocumentation(const Path &path) const {
        return path.parent_path() != root.parent_path();
    }
    struct References {
        Entries entries;
        Documents files;
    };
    std::map<Path, References> references;

    Skills(const Path &target, bool workspaceRoot);
};

inline bool has(const Entries &entries, const Path &name, fs::file_type type) {
    auto entry = entries.find(name);
    return entry != entries.end() && entry->second == type;
}

bool validUtf8(const std::string &text);
std::string trimWhitespace(const std::string &text);
bool isSkillFilename(const Path &name);
}
