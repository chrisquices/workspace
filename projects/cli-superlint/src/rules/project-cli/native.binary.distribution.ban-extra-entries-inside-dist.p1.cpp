// @description When dist exists, it may contain only the expected CLI executable and regular YAML files.

#include "project.hpp"

namespace cli {
void ban_extra_entries_inside_dist(Project &p) {
    for (const auto &f : p.files) {
        const Path path(f.path);
        if (path.parent_path() != "dist" || f.path == p.target)
            continue;
        if (f.regular && !f.link && (path.extension() == ".yaml" || path.extension() == ".yml"))
            continue;
        p.fail("Unexpected entry.", f.path);
    }
}
}
