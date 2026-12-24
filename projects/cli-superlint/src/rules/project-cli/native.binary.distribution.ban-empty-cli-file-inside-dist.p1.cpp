// @description The CLI file in dist must not be empty.

#include "project.hpp"

namespace cli {
void ban_empty_cli_file_inside_dist(Project &p) {
    if (p.file(p.target) && !fs::file_size(p.binary))
        p.fail("The CLI file in dist must not be empty.");
}
}
