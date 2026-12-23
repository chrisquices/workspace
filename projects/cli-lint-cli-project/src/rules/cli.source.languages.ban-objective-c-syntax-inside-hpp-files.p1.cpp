// @description Keep .hpp files compatible with C++ by moving Objective-C syntax into .mm files.

#include "project.hpp"

namespace cli {
void ban_objective_c_syntax_inside_hpp_files(Project &p) {
    p.native(".hpp", [&](auto &path, auto &syntax) {
        if (syntax.objc)
            p.fail("Objective-C syntax in a .hpp file.", path, syntax.objc);
    });
}
}
