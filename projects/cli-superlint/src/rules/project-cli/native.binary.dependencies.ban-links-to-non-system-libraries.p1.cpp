// @description The executable in dist may link directly only to macOS system libraries.

#include "project.hpp"

namespace cli {
void ban_links_to_non_system_libraries(Project &p) {
    for (auto &s : p.architectures())
        for (auto &path : s.libraries) {
            Path library(path);
            if ((!path.starts_with("/usr/lib/") && !path.starts_with("/System/Library/")) ||
                find(library.begin(), library.end(), "..") != library.end())
                p.fail(s.arch + " links to " + path, "", 0, "Statically link or embed the dependency.");
        }
}
}
