// @description Only empty workspace folders need a .gitkeep placeholder.

#include "skill_directories.hpp"

namespace workspace {
void structure_placeholders_ban_redundant_gitkeep(const Skills &index, const Report &report) {
    for (const auto &path : index.redundantMarkers)
        report(path, "Remove .gitkeep from this nonempty folder.");
}
}
