// @description Only folders may sit directly inside src/runtimes.

#include "project.hpp"

namespace cli {
void require_only_folders_directly_inside_src_runtimes(Project &p) { p.only("src/runtimes", true); }
}
