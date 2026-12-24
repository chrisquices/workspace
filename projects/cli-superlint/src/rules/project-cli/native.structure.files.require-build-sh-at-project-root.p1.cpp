// @description The project root must contain a file named build.sh.

#include "project.hpp"

namespace cli {
void require_build_sh_at_project_root(Project &p) { p.requireFile("build.sh"); }
}
