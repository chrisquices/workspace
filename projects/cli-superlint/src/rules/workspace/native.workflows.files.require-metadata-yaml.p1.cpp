// @description Every workflow folder must contain a regular metadata.yaml file.

#include "skill_directories.hpp"

namespace workspace {
void workflows_files_require_metadata_yaml(const Skills &index, const Report &report) {
    for (const auto &[folder, workflow] : index.workflows)
        if (!has(index.workflowEntries, folder / "metadata.yaml", fs::file_type::regular))
            report(folder / "metadata.yaml", "Create a regular file named exactly metadata.yaml.");
}
}
