// @description Workflow command names must use kebab-case.

#include "skill_directories.hpp"

namespace workspace {
void workflows_commands_require_kebab_case(const Skills &index, const Report &report) {
    for (const auto &[folder, workflow] : index.workflows)
        for (const auto &command : workflow.commands)
            if (!kebabCase(command.name))
                report(folder / "metadata.yaml", "Use kebab-case for command '" + command.name + "'.");
}
}
