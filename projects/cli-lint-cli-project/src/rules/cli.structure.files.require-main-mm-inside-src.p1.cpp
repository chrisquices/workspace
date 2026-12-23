// @description The CLI entry point must be a regular file named main.mm directly inside src.

#include "project.hpp"

namespace cli {
void require_main_mm_inside_src(Project &p) {
    if (p.dir("src") && !p.file("src/main.mm"))
        p.fail("Missing regular file src/main.mm.", "src/main.mm", 0,
               "Provide an Objective-C++ entry point at src/main.mm.");
}
}
