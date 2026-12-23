// @description The short_description in agents/openai.yaml must have a nonempty value on line 3.

#include "skill_routing.hpp"

namespace workspace {
void require_nonempty_short_description(const Skills &index, const Report &report) {
    for (const auto &[path, doc] : index.interfaces) {
        if (!doc)
            continue;
        if (auto value = doc->interfaceField(3, "short_description"); value && value->empty())
            finding(report, path, 3,
                    "Give short_description a nonempty value and close any quotes on this line.");
    }
}
}
