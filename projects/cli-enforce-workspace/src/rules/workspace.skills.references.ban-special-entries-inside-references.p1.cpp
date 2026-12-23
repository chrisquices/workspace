// @description Only regular files and real directories may appear anywhere inside a skill’s references folder.

#include "skill_routing.hpp"

namespace workspace {
void ban_special_entries_inside_references(const Skills &index, const Report &report) {
    for (const auto &[root, tree] : index.references) {
        for (const auto &[relative, type] : tree.entries)
            if (type != fs::file_type::regular && type != fs::file_type::directory)
                report(root / relative, "Replace this link or special entry with a local file or folder.");
    }
}
}
