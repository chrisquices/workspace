// @description The project folder must sit directly inside workspace/projects/.

#include "project.hpp"

namespace cli {
void require_project_directly_inside_workspace_projects(Project &p) {
    if (!p.validRoot())
        p.fail("Project must be directly inside workspace/projects/.");
}
}
