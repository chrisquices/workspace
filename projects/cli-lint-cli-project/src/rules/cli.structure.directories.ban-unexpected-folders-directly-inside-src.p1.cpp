// @description Only core, helpers, img, models, rules, runtimes and tools folders are allowed directly inside src.

#include "project.hpp"

namespace cli {
void ban_unexpected_folders_directly_inside_src(Project &p) {
    for (auto &f : p.files)
        if (f.directory && Path(f.path).parent_path() == "src" && !folders.contains(Path(f.path).filename()))
            p.fail("Unrecognized folder directly under src.", f.path, 0,
                   "Use one of " + join(Strings(folders.begin(), folders.end())) + ".");
}
}
