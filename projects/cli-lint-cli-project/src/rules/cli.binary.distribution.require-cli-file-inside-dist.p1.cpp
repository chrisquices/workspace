// @description When dist exists, it must contain a regular file named after the project without the cli- prefix.

#include "project.hpp"

namespace cli {
void require_cli_file_inside_dist(Project &p) {
    if (!p.dir("dist") || !p.file(p.target))
        p.fail("Expected a regular executable at " + p.target + ".");
}
}
