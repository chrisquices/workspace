// @description The display_name in agents/openai.yaml must have a nonempty value on line 2.

#include "skill_routing.hpp"

namespace workspace {
void require_nonempty_display_name(const Skills &index, const Report &report) {
    for (const auto &[path, doc] : index.interfaces) {
        if (!doc)
            continue;
        if (auto value = doc->interfaceField(2, "display_name"); value && value->empty())
            finding(report, path, 2, "Give display_name a nonempty value and close any quotes on this line.");
    }
}
}
