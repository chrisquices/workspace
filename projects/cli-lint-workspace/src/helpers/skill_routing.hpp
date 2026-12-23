#pragma once
#include "skill_directories.hpp"

namespace workspace {
inline const std::string docsHeading = "## Required Docs";
inline const std::string instructionsHeading = "## Instructions";

struct Route {
    size_t number;
    std::optional<std::string> bullet;
    std::vector<std::string> links, targets;
    bool none = false;
};

struct Section {
    size_t heading = 0;
    std::vector<Route> items;
};

struct Routing {
    Section docs, instructions;
    std::vector<size_t> unexpected, repeated;
};
Routing parseRouting(const std::vector<std::string> &lines);
std::optional<Path> referencePath(const std::string &target);
bool referenceExists(Path folder, const Path &relative);
bool emptyReference(const Path &path);

std::string decodeEntities(const std::string &target);
std::optional<Path> localPath(const std::string &target);
void indexMarkdown(SkillDocument &doc, bool router);
bool localTargetExists(const Skills &index, const Path &target);
std::vector<DocumentLink> documentLinks(const std::vector<std::string> &lines, bool reference);
std::optional<Path> resolveLocal(const Path &relativeSource, const Path &target);
inline const Path protocolPath = "skills/load-agent-protocol/SKILL.md";

enum class Spacing { ReferenceTitle, Metadata, Docs, BeforeInstructions, AfterInstructions, Consecutive };
bool repairSpacing(const Path &path, Spacing change);

inline void finding(const Report &report, const Path &path, size_t line, const std::string &message) {
    report(path, "Line " + std::to_string(line) + ". " + message);
}
}
