// @description Root folders and directories under docs/, skills/ and workflows/ must use kebab-case.

#include "skill_directories.hpp"
#include <regex>

namespace workspace {
void structure_directories_require_kebab_case(const Skills &index, const Report &report) {
    static const std::regex kebab("[a-z0-9]+(-[a-z0-9]+)*");
    for (const auto &path : index.directories) {
        auto name = path.filename().string();
        if (path.parent_path() == index.root.parent_path() && name.starts_with('.'))
            name.erase(0, 1);
        if (!std::regex_match(name, kebab))
            report(path, "Use lowercase words or digits separated by single hyphens.");
    }
}
}
