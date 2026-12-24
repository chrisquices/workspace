// @description A missing option value must return exit code 2.
// @requires-contract

#include "project.hpp"

namespace cli {
void require_exit_code_2_for_missing_values(Project &p) {
    auto flag = missingValueFlag(p);
    if (int status = p.call(flag).status; status != 2)
        p.fail("Expected exit code 2 for " + flag + " without a value, got " + to_string(status) + ".");
}
}
