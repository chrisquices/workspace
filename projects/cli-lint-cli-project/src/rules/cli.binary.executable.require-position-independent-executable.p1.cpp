// @description Every architecture in the dist executable must support loading at randomized memory addresses.

#include "project.hpp"

namespace cli {
void require_position_independent_executable(Project &p) {
    for (auto &s : p.architectures())
        if (!s.pie)
            p.fail(s.arch + " is missing MH_PIE.");
}
}
