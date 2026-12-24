// @description Line 3 of agents/openai.yaml must declare the short_description field.

#include "skill_routing.hpp"

namespace workspace {
void require_short_description_field_on_line_3(const Skills &index, const Report &report) {
    for (const auto &[path, doc] : index.interfaces) {
        if (!doc)
            continue;
        if (!doc->interfaceField(3, "short_description"))
            finding(report, path, 3, "Add the short_description field under interface.");
    }
}
}
