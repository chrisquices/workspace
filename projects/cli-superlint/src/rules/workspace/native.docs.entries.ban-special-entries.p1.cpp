// @description Only real files and directories may appear inside docs/.

#include "skill_routing.hpp"

namespace workspace {
void docs_entries_ban_special_entries(const Skills &index, const Report &report) {
    for (const auto &[name, type] : index.docsEntries)
        if (type != fs::file_type::regular && type != fs::file_type::directory)
            report(index.root.parent_path() / "docs" / name, "Move this symlink or special entry outside docs/.");
}
}
