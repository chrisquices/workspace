// @description Every architecture in the dist executable must target macOS.

#include "project.hpp"

namespace cli {
void require_macos_target(Project &p) {
    for (auto &s : p.architectures())
        if (!s.mac)
            p.fail(s.arch + " must target macOS.");
}
}
