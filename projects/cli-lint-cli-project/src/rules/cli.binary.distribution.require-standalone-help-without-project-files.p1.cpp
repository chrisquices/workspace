// @description Running --help with only the executable in a temporary folder must produce the same output.

#include "project.hpp"

namespace cli {
void require_standalone_help_without_project_files(Project &p) { p.standalone("--help"); }
}
