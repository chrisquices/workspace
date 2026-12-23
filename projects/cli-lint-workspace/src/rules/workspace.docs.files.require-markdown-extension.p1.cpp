// @description Files in docs/ must use lowercase .md except for docs/.gitkeep.

#include "skill_routing.hpp"

namespace workspace {
void docs_files_require_markdown_extension(const Skills &index, const Report &report) {
    for (const auto &[name, type] : index.docsEntries)
        if (type == fs::file_type::regular && name != ".gitkeep" && name.extension() != ".md")
            report(index.root.parent_path() / "docs" / name, "Use the lowercase .md extension in docs/.");
}
}
