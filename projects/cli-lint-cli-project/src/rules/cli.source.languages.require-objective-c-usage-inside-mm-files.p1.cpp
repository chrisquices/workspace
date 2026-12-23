// @description Each .mm file must use Objective-C syntax. Use .cpp for plain C++ implementations.

#include "project.hpp"

namespace cli {
void require_objective_c_usage_inside_mm_files(Project &p) {
    p.native(".mm", [&](auto &path, auto &syntax) {
        if (!syntax.objc)
            p.fail("No Objective-C syntax found.", path, 0,
                   path == "src/main.mm" ? "Use an Objective-C++ entry point."
                                         : "Move plain C++ code to a .cpp file.");
    });
}
}
