// @description Each skill’s references folder must contain a regular file named exactly instructions.md at its root.

#include "skill_routing.hpp"

namespace workspace {
void require_instructions_md_inside_references(const Skills &index, const Report &report) {
    for (const auto &[root, tree] : index.references) {
        if (!has(tree.entries, "instructions.md", fs::file_type::regular))
            report(root / "instructions.md",
                   "Create references/instructions.md as the main guide for this skill.");
    }
}
}
