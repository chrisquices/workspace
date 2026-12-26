// @description Require an executable deploy.sh directly inside the site project.

#include "project.hpp"
#include <unistd.h>

namespace cli {
void require_executable_deploy_sh_at_project_root(Project &p) {
    p.requireFile("deploy.sh");
    if (p.file("deploy.sh") && access((p.root / "deploy.sh").c_str(), X_OK) != 0)
        p.fail("deploy.sh is not executable.", "deploy.sh", 0, "Run chmod +x deploy.sh at the project root.");
}
}
