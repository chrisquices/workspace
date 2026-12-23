// @description Line 3 of SKILL.md must start with the unindented description field.

#include "skill_directories.hpp"

namespace workspace {
void require_description_field_on_line_3(const Skills &index, const Report &report) {
    for (const auto &[path, doc] : index.documents)
        if (doc && (!doc->description))
            report(path, "Start line 3 with 'description: ' without indentation.");
}
}
