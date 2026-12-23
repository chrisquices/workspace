// @description The project folder name must start with "cli-".

#include "project.hpp"

namespace cli {
void require_project_folder_name_to_start_with_cli_prefix(Project &p) {
    if (!p.root.filename().string().starts_with("cli-"))
        p.fail("Project name must start with cli-: " + p.root.filename().string());
}
}
