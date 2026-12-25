// @description The CLI must reject a positional argument with exit code 2.

#include "project.hpp"

namespace cli {
void require_exit_code_2_for_positional_arguments(Project &p) {
    if (int status = p.call(positional).status; status != 2)
        p.fail("Expected exit code 2 for a positional argument, got " + to_string(status) + ".");
}
}
