// @description Python scripts in workflows must have valid syntax.

#include "check_script_syntax.hpp"

namespace workspace {
void workflows_scripts_require_valid_python_syntax(const Skills &index, const Report &report) {
    for (const auto &[path, type] : index.workflowEntries) {
        if (type != fs::file_type::regular || path.extension() != ".py")
            continue;
        auto error = pythonSyntaxError(path);
        if (!error.empty())
            report(path, error);
    }
}
}
