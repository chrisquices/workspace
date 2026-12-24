// @description Source files must not hardcode paths to neighboring CLI projects.

#include "project.hpp"

namespace cli {
void ban_hardcoded_paths_to_other_cli_projects(Project &p) {
    p.scan({R"re((([.][.]/)+|(~|\$HOME|\$\{HOME\})/Projects/)cli-[a-zA-Z0-9][a-zA-Z0-9_.-]*)re"},
           "Keep the build independent of neighboring CLI checkouts.", false);
}
}
