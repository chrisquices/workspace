// @description Files under docs/, skills/ and workflows/ must use kebab-case.

#include "skill_directories.hpp"

namespace workspace {
void structure_files_require_kebab_case(const Skills &index, const Report &report) {
    for (const auto &path : index.files) {
        auto name = path.filename();
        if (name == ".gitkeep" || (name == "SKILL.md" && path.parent_path().parent_path() == index.root))
            continue;
        auto ext = name.extension().string();
        if (!kebabCase(name.stem().string()) || (!ext.empty() && !kebabCase(ext.substr(1))))
            report(path, "Use lowercase words or digits separated by single hyphens, such as setup-guide.md.");
    }
}
}
