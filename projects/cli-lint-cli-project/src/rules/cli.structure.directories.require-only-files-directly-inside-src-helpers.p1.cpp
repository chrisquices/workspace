// @description Only files may sit directly inside src/helpers.

#include "project.hpp"

namespace cli {
void require_only_files_directly_inside_src_helpers(Project &p) { p.only("src/helpers", false); }
}
