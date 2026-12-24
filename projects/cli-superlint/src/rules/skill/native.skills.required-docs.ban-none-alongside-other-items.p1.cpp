// @description Under ## Required Docs in SKILL.md, None must be the only prerequisite when used.

#include "skill_routing.hpp"

namespace workspace {
void ban_none_alongside_other_items(const Skills &index, const Report &report) {
    for (const auto &[path, document] : index.documents) {
        if (!document)
            continue;
        const auto &items = document->routing->docs.items;
        size_t count = 0;
        for (const auto &item : items)
            if (item.bullet && !item.bullet->empty())
                ++count;
        if (count > 1)
            for (const auto &item : items)
                if (item.none)
                    finding(report, path, item.number,
                            "Remove the None entry when other prerequisites are listed.");
    }
}
}
