// @description The project root must contain a src folder.
// @autofix

#include "project.hpp"

namespace cli {
void require_src_at_project_root(Project &p) {
    if (!p.dir("src"))
        p.fail("Expected directory: src", "src");
}
}
