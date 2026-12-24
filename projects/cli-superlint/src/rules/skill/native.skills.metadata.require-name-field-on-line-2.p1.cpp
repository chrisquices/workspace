// @description Line 2 of SKILL.md must start with the unindented name field.

#include "skill_directories.hpp"

namespace workspace {
void require_name_field_on_line_2(const Skills &index, const Report &report) {
    for (const auto &[path, doc] : index.documents)
        if (doc && (!doc->name))
            report(path, "Start line 2 with 'name: ' without indentation.");
}
}
