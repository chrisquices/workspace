// @description The root build.sh must pass Bash syntax validation.

#include "check_script_syntax.hpp"

namespace cli {
void require_valid_bash_syntax_in_build_sh(Project &p) {
    if (!p.file("build.sh"))
        return;
    auto error = bashSyntaxError(p.root / "build.sh");
    if (!error.empty())
        p.fail(error, "build.sh");
}
}
