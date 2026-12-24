// @description The only entry allowed in src/img is the file logo.svg.

#include "project.hpp"

namespace cli {
void ban_everything_except_logo_svg_inside_src_img(Project &p) {
    for (auto &f : p.files)
        if (Path(f.path).parent_path() == "src/img" && (!f.regular || f.path != "src/img/logo.svg"))
            p.fail("Unexpected entry.", f.path);
}
}
