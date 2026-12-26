// @description Require a src directory at the site root.

#include "project.hpp"

namespace cli {
void require_site_source_directory(Project &p) {
    if (!p.dir("src"))
        p.fail("Create a src directory at the site root.", "src");
}
}
