// @description The dist executable must not request permission to run code from the stack.

#include "project.hpp"

namespace cli {
void ban_executable_stack(Project &p) {
    for (auto &s : p.architectures())
        if (s.stack)
            p.fail(s.arch + " requests an executable stack.");
}
}
