// @description The Usage section of --help must start with a command that invokes this CLI.

#include "project.hpp"

namespace cli {
void require_usage_section_in_help_output(Project &p) {
    if (!invocation(p.section("Usage").front(), p.executable))
        p.fail("Start the Usage section with an invocation of " + p.executable + ".");
}
}
