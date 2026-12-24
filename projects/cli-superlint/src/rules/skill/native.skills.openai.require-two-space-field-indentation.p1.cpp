// @description Indent the fields on lines 2 and 3 of agents/openai.yaml with exactly two spaces.

#include "skill_routing.hpp"

namespace workspace {
void require_two_space_field_indentation(const Skills &index, const Report &report) {
    for (const auto &[path, doc] : index.interfaces) {
        if (!doc)
            continue;
        for (size_t n = 2; n <= 3 && n <= doc->lines.size(); ++n) {
            const auto &line = doc->lines[n - 1];
            if (!trimWhitespace(line).empty() && line.find_first_not_of(" \t") != 2)
                finding(report, path, n, "Indent the field with exactly two spaces.");
            else if (!trimWhitespace(line).empty() && !line.starts_with("  "))
                finding(report, path, n, "Use spaces instead of tabs for indentation.");
        }
    }
}
}
