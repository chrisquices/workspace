// @description The dist executable must not embed environment variables for the dynamic loader.

#include "project.hpp"

namespace cli {
void ban_embedded_dynamic_loader_environment_variables(Project &p) {
    for (auto &s : p.architectures())
        if (s.environment)
            p.fail(s.arch + " embeds dynamic loader variables.");
}
}
