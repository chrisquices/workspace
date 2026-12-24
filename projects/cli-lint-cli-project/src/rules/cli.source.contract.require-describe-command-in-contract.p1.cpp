// @description Declare the --describe command for this executable in contract.yaml.

#include "project.hpp"

namespace cli {
void require_describe_command_in_contract(Project &p) {
    const auto &doc = p.doc();
    const Json::json_pointer path("/commands/describe/command");
    const string expected = "./dist/" + p.executable + " --describe";
    if (!doc.data.contains(path) || doc.data.at(path) != expected)
        p.fail("Set commands.describe.command to " + expected, "contract.yaml", doc.line(path.to_string()));
}
}
