// @description The Options section of --help must list the --help flag.

#include "project.hpp"

namespace cli {
void require_help_flag_inside_options_section(Project &p) {
    for (auto &row : p.section("Options"))
        for (auto &flag : flags(row))
            if (flag == "--help")
                return;
    p.fail("Document --help under Options.");
}
}
