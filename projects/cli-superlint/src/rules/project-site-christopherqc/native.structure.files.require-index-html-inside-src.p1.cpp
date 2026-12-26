// @description Require a regular index.html directly inside src.

#include "project.hpp"

namespace cli {
void require_index_html_inside_src(Project &p) {
    if (p.dir("src") && !p.file("src/index.html"))
        p.fail("Create a regular src/index.html.", "src/index.html");
}
}
