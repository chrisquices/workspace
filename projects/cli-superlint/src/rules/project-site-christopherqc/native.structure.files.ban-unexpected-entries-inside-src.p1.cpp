// @description Allow only index.html and optional css, img, lib and data directories directly inside src.

#include "project.hpp"

namespace cli {
void ban_unexpected_entries_inside_src(Project &p) {
    static const Names directories = {"src/css", "src/img", "src/lib", "src/data"};
    for (const auto &entry : p.files) {
        if (Path(entry.path).parent_path() != "src" || entry.path == "src/index.html") continue;
        if (!entry.directory || !directories.contains(entry.path))
            p.fail("Unexpected entry directly inside src.", entry.path);
    }
}
}
