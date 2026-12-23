// @description Documents in docs/ must contain text.

#include "skill_routing.hpp"

namespace workspace {
void docs_files_require_content(const Skills &index, const Report &report) {
    for (const auto &[path, doc] : index.markdown)
        if (index.isDocumentation(path) && doc && !doc->hasContent())
            report(path, "Add content to this empty document.");
}
}
