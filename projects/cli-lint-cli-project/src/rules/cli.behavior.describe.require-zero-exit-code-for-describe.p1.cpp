// @description Running --describe must return exit code 0.

#include "project.hpp"

namespace cli {
void require_zero_exit_code_for_describe(Project &p) {
    if (int status = p.call("--describe").status; status != 0)
        p.fail("Expected exit code 0 for --describe, got " + to_string(status) + ".");
}
}
