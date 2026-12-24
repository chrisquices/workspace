// @description In contract.yaml, set commands.build.command to ./build.sh.

#include "project.hpp"

namespace cli {
void require_build_command_to_target_root_build_sh(Project &p) {
    const auto &doc = p.doc();
    const Json::json_pointer path("/commands/build/command");
    const string expected = "./build.sh";
    if (doc.data.contains(path) && doc.data.at(path) != expected)
        p.fail("Set commands.build.command to " + expected, "contract.yaml", doc.line(path.to_string()));
}
}
