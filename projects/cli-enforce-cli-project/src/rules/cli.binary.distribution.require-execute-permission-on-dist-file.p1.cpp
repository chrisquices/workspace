// @description The CLI file in dist must have execute permission.

#include "project.hpp"
#include <unistd.h>

namespace cli {
void require_execute_permission_on_dist_file(Project &p) {
    if (p.file(p.target) && access(p.binary.c_str(), X_OK) != 0)
        p.fail("The current user cannot execute this file.", "", 0,
               "Check the file permissions and volume settings before running this build.");
}
}
