// @description The current user must be able to execute build.sh at the project root.

#include "project.hpp"
#include <unistd.h>

namespace cli {
void require_execute_permission_on_build_sh(Project &p) {
    if (p.file("build.sh") && access((p.root / "build.sh").c_str(), X_OK) != 0)
        p.fail("build.sh is not executable.", "build.sh", 0, "Run chmod +x build.sh at the project root.");
}
}
