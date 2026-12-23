// @description Keep .cpp files compatible with C++ by moving Objective-C syntax into .mm files.

#include "project.hpp"

namespace cli {
void ban_objective_c_syntax_inside_cpp_files(Project &p) {
    p.native(".cpp", [&](auto &path, auto &syntax) {
        if (syntax.objc)
            p.fail("Objective-C syntax in a .cpp file.", path, syntax.objc);
    });
}
}
