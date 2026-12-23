// @description Each skill folder must contain only regular files and real directories at its top level.

#include "skill_directories.hpp"

namespace workspace {
void ban_special_entries_at_skill_root(const Skills &index, const Report &report) {
    for (const auto &[folder, items] : index.skills)
        for (const auto &[name, type] : items)
            if (type != fs::file_type::directory && type != fs::file_type::regular)
                report(folder / name, "Replace this link or special entry with a regular file or real folder.");
}
}
