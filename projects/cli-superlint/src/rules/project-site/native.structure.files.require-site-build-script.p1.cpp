// @description Require a regular build.sh at the site root.

#include "project.hpp"

namespace cli {
void require_site_build_script(Project &p) { p.requireFile("build.sh"); }
}
