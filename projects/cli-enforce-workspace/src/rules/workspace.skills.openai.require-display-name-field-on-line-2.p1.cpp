// @description Line 2 of agents/openai.yaml must declare the display_name field.

#include "skill_routing.hpp"

namespace workspace {
void require_display_name_field_on_line_2(const Skills &index, const Report &report) {
    for (const auto &[path, doc] : index.interfaces) {
        if (!doc)
            continue;
        if (!doc->interfaceField(2, "display_name"))
            finding(report, path, 2, "Add the display_name field under interface.");
    }
}
}
