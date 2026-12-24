// @description Access Apple frameworks from .mm implementations instead of including them in .cpp files.

#include "project.hpp"

namespace cli {
void ban_apple_frameworks_inside_cpp_files(Project &p) {
    p.native(".cpp", [&](auto &path, auto &syntax) {
        if (syntax.frameworkLine)
            p.fail("Direct dependency on the " + syntax.framework + " framework.", path,
                   syntax.frameworkLine);
    });
}
}
