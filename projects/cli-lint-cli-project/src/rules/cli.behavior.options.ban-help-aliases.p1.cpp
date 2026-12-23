// @description The executable must reject -h, --h and -help as aliases for --help.

#include "project.hpp"

namespace cli {
void ban_help_aliases(Project &p) {
    for (auto &arg : Strings{"-h", "--h", "-help"})
        if (!p.call(arg).status)
            p.fail("The CLI accepted " + arg + " as an alias.");
}
}
