// @description End agents/openai.yaml after line 3 without additional fields, comments or blank lines.

#include "skill_routing.hpp"

namespace workspace {
void ban_lines_after_line_3(const Skills &index, const Report &report) {
    for (const auto &[path, doc] : index.interfaces) {
        if (!doc)
            continue;
        if (doc->lines.size() > 3)
            finding(report, path, 4, "Remove additional lines after short_description.");
    }
}
}
