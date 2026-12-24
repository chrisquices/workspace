// @description The executable in dist must support Apple Silicon (arm64).

#include "project.hpp"

namespace cli {
void require_arm64_support(Project &p) {
    auto &slices = p.architectures();
    if (none_of(slices.begin(), slices.end(), [](auto &s) { return s.arm; }))
        p.fail("The executable must contain an arm64 Mach-O executable slice.");
}
}
