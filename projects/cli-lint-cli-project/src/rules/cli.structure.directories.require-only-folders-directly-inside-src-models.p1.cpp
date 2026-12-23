// @description Only folders may sit directly inside src/models.

#include "project.hpp"

namespace cli {
void require_only_folders_directly_inside_src_models(Project &p) { p.only("src/models", true); }
}
