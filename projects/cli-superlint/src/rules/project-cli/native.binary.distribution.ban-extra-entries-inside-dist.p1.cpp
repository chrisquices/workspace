// @description When dist exists, it may contain only the expected CLI executable.

#include "project.hpp"

namespace cli {
void ban_extra_entries_inside_dist(Project &p) {
    for (auto &f : p.files)
        if (Path(f.path).parent_path() == "dist" && f.path != p.target)
            p.fail("Unexpected entry.", f.path);
}
}
