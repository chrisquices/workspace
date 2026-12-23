// @description No memory segment of the dist executable may start with both write and execute permissions.

#include "project.hpp"

namespace cli {
void ban_simultaneously_writable_and_executable_segments(Project &p) {
    for (auto &s : p.architectures())
        for (auto &segment : s.writable)
            p.fail(s.arch + " maps " + segment + " as writable and executable.");
}
}
