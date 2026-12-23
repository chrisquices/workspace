// @description Only main.mm may sit directly inside src. Put all other files in subfolders.

#include "project.hpp"

namespace cli {
void ban_files_other_than_main_directly_inside_src(Project &p) {
    for (auto &f : p.files)
        if (!f.directory && Path(f.path).parent_path() == "src" && (!f.regular || f.path != "src/main.mm"))
            p.fail("Only src/main.mm may be a file directly under src.", f.path, 0,
                   "Move application logic to src/core or choose the matching src subfolder.");
}
}
