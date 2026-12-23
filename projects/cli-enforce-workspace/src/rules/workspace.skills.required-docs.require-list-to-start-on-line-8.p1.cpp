// @description Start the Required Docs list on line 8 of SKILL.md. Use - None when no prerequisites apply.

#include "skill_routing.hpp"

namespace workspace {
void require_list_to_start_on_line_8(const Skills &index, const Report &report) {
    for (const auto &[path, document] : index.documents) {
        if (!document)
            continue;
        const auto &docs = document->routing->docs;
        if (docs.heading == 6 && (docs.items.empty() || docs.items.front().number != 8))
            finding(report, path, 8, "Start the prerequisite list here or write - None.");
    }
}
}
