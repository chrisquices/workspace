// @description Only metadata, JSON or YAML configuration and declared scripts belong in workflow folders.

#include "skill_directories.hpp"

namespace workspace {
void workflows_files_ban_unexpected_files(const Skills &index, const Report &report) {
    for (const auto &[path, type] : index.workflowEntries) {
        auto workflow = index.workflows.find(path.parent_path());
        if (type != fs::file_type::regular || workflow == index.workflows.end() || workflowConfig(path))
            continue;
        auto relative = path.lexically_relative(index.root.parent_path()).string();
        bool declared = false;
        for (const auto &command : workflow->second.commands)
            if (command.script == relative)
                declared = true;
        if (!declared)
            report(path, "Declare this script in metadata.yaml or remove the unexpected file.");
    }
}
}
