// @description Running the CLI with --help must leave standard error empty.

#include "project.hpp"

namespace cli {
void require_empty_stderr_when_displaying_help(Project &p) {
    if (!p.call().err.empty())
        p.fail("--help must leave stderr empty.");
}
}
