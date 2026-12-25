// @description Each command must name a real script by its exact workspace-relative path.

#include "skill_directories.hpp"

namespace workspace {
void workflows_commands_require_existing_script(const Skills &index, const Report &report) {
    auto root = index.root.parent_path();
    for (const auto &[folder, workflow] : index.workflows) {
        auto prefix = folder.lexically_relative(root).string() + "/";
        for (const auto &command : workflow.commands) {
            Path path(command.script);
            if (command.script != prefix + path.filename().string() ||
                !has(index.workflowEntries, root / path, fs::file_type::regular))
                report(folder / "metadata.yaml", "Set argv for '" + command.name +
                       "' to reference an existing script under " + prefix + " (found '" + command.script + "').");
        }
    }
}
}
