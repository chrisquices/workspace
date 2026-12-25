// @description Workflow JSON and YAML files must parse successfully.

#include "skill_directories.hpp"

namespace workspace {
void workflows_config_require_valid_syntax(const Skills &index, const Report &report) {
    for (const auto &[folder, workflow] : index.workflows)
        for (const auto &[path, error] : workflow.errors)
            report(path, "Correct the configuration syntax. " + error);
}
}
