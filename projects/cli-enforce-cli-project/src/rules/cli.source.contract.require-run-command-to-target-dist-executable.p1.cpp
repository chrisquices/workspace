// @description In contract.yaml, set commands.run.command to ./dist/<executable> using the project name without cli-.

#include "project.hpp"

namespace cli {
void require_run_command_to_target_dist_executable(Project &p) {
    const auto &doc = p.doc();
    const Json::json_pointer path("/commands/run/command");
    const string expected = "./dist/" + p.executable;
    if (doc.data.contains(path) && doc.data.at(path) != expected)
        p.fail("Set commands.run.command to " + expected, "contract.yaml", doc.line(path.to_string()));
}
}
