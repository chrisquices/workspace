// @description The --help output must contain an Options section.

#include "project.hpp"

namespace cli {
void require_options_section_in_help_output(Project &p) { p.section("Options"); }
}
