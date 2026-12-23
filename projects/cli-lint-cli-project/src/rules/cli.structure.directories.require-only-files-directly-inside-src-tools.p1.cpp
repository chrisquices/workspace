// @description Only files may sit directly inside src/tools.

#include "project.hpp"

namespace cli {
void require_only_files_directly_inside_src_tools(Project &p) { p.only("src/tools", false); }
}
