// @description Workflow folders must have no subfolders.

#include "skill_directories.hpp"

namespace workspace {
void workflows_directories_ban_nested_folders(const Skills &index, const Report &report) {
    for (const auto &[path, type] : index.workflowEntries)
        if (type == fs::file_type::directory && !index.workflows.contains(path))
            report(path, "Keep workflow files directly inside the workflow folder.");
}
}
