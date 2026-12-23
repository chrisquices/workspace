// @description The CLI must return exit code 2 when it receives an unknown option.

#include "project.hpp"

namespace cli {
void require_exit_code_2_for_unknown_options(Project &p) {
    if (int status = p.call(unknown).status; status != 2)
        p.fail("Expected exit code 2 for " + unknown + ", got " + to_string(status) + ".");
}
}
