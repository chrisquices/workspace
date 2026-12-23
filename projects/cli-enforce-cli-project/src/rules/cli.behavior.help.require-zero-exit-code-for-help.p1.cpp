// @description Running the CLI with --help must return exit code 0.

#include "project.hpp"

namespace cli {
void require_zero_exit_code_for_help(Project &p) {
    if (int status = p.call().status)
        p.fail("--help exited with " + to_string(status) + ". Expected 0.");
}
}
