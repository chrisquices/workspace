// @description Line 1 of agents/openai.yaml must be exactly interface: without indentation.

#include "skill_routing.hpp"

namespace workspace {
void require_interface_key_on_line_1(const Skills &index, const Report &report) {
    for (const auto &[path, doc] : index.interfaces) {
        if (!doc)
            continue;
        if (!doc->matches(1, "interface:"))
            finding(report, path, 1, "Put interface: at the start of the file on its own line.");
    }
}
}
