// @description The src folder must contain an img folder.
// @autofix

#include "project.hpp"

namespace cli {
void require_img_inside_src(Project &p) {
    if (!p.dir("src/img"))
        p.fail(p.dir("src") ? "Expected directory: src/img" : "Missing src/img folder.", "src/img");
}
}
