// @description The logo.svg file inside src/img must not be empty.

#include "project.hpp"

namespace cli {
void ban_empty_logo_svg_inside_src_img(Project &p) {
    if (p.file("src/img/logo.svg") && !fs::file_size(p.root / "src/img/logo.svg"))
        p.fail("src/img/logo.svg must not be empty.", "src/img/logo.svg");
}
}
