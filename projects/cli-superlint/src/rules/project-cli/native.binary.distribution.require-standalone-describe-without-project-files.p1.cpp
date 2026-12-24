// @description Running --describe with only the executable in a temporary folder must produce the same output.

#include "project.hpp"

namespace cli {
void require_standalone_describe_without_project_files(Project &p) { p.standalone("--describe"); }
}
