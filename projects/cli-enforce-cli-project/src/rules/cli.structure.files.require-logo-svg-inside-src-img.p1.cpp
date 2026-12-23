// @description The src/img folder must contain a file named logo.svg.

#include "project.hpp"

namespace cli {
void require_logo_svg_inside_src_img(Project &p) {
    if (p.dir("src/img") && !p.file("src/img/logo.svg"))
        p.fail("Expected file: src/img/logo.svg", "src/img/logo.svg");
}
}
