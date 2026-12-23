// @description Workflows must contain only regular files and real directories.

#include "skill_directories.hpp"

namespace workspace {
void workflows_contents_ban_special_entries(const Skills &index, const Report &report) {
    for (const auto &[path, type] : index.workflowEntries)
        if (type != fs::file_type::regular && type != fs::file_type::directory)
            report(path, "Remove this symbolic link or special entry from workflows/.");
}
}
