// @description The CLI file in dist must have execute permission.

#include "project.hpp"

namespace cli {
void require_execute_permission_on_dist_file(Project &p) {
    if (p.file(p.target) && (fs::status(p.binary).permissions() & fs::perms(0111)) == fs::perms::none)
        p.fail("Missing execute permission.");
}
}
