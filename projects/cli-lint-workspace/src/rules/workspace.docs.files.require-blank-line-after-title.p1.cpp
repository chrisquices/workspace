// @description Line 2 after a title in docs/ must be empty.

#include "skill_routing.hpp"

namespace workspace {
void docs_files_require_blank_line_after_title(const Skills &index, const Report &report) {
    for (const auto &[path, doc] : index.markdown)
        if (index.isDocumentation(path) && doc && doc->hasTitle() && !doc->matches(2, ""))
            finding(report, path, 2, "Leave line 2 completely empty after the title.");
}
}
