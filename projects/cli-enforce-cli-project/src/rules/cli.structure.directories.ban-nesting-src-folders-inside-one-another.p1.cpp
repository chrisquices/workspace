// @description Never nest core, helpers, img, models, rules, runtimes or tools inside any of those folders, even several levels deep.

#include "project.hpp"

namespace cli {
void ban_nesting_src_folders_inside_one_another(Project &p) {
    for (auto &f : p.files) {
        Path path = f.path;
        if (!f.directory || !f.path.starts_with("src/") || path.parent_path() == "src")
            continue;
        if (folders.contains(*next(path.begin())) && folders.contains(path.filename()))
            p.fail("Unexpected nested folder.", f.path);
    }
}
}
