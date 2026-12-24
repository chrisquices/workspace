// @description Declare the --help command for this executable in contract.yaml.

#include "project.hpp"

namespace cli {
void require_help_command_in_contract(Project &p) {
    const auto &doc = p.doc();
    const Json::json_pointer path("/commands/help/command");
    const string expected = "./dist/" + p.executable + " --help";
    if (!doc.data.contains(path) || doc.data.at(path) != expected)
        p.fail("Set commands.help.command to " + expected, "contract.yaml", doc.line(path.to_string()));
}
}
