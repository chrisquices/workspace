// @description The Examples section of --help must show at least one command using this CLI.

#include "project.hpp"

namespace cli {
void require_command_example_in_help_output(Project &p) {
    auto entries = p.section("Examples");
    if (none_of(entries.begin(), entries.end(), [&](auto &row) { return invocation(row, p.executable); }))
        p.fail("Show a command under Examples.");
}
}
