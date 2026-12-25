// @description Documents in docs/ must start with a level one heading.

#include "skill_routing.hpp"

namespace workspace {
void docs_files_require_heading_one(const Skills &index, const Report &report) {
    for (const auto &[path, doc] : index.markdown)
        if (index.isDocumentation(path) && doc && doc->hasContent() && !doc->hasTitle())
            finding(report, path, 1, "Start with '# ' followed by a nonempty title.");
}
}
