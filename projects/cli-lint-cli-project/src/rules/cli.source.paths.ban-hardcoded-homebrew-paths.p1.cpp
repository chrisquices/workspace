// @description Source files must not hardcode Homebrew installation paths.

#include "project.hpp"

namespace cli {
void ban_hardcoded_homebrew_paths(Project &p) {
    p.scan({R"re(/(opt/homebrew|usr/local/(Cellar|Homebrew|opt|Caskroom))(/|[^a-zA-Z0-9_.-]|$))re"},
           "Pin and fetch the dependency during the build and use its staged path.", false);
}
}
