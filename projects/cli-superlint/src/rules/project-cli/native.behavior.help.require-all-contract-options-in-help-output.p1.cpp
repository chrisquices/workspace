// @description The Options section of --help must list every option declared in contract.yaml.
// @requires-contract

#include "project.hpp"

namespace cli {
void require_all_contract_options_in_help_output(Project &p) {
    Names shown;
    for (auto &row : p.section("Options"))
        for (auto &flag : flags(row))
            shown.insert(flag);
    auto document = resolve(p.doc().data);
    visitOptions(document, [&](const Json &field, const string &) {
        string flag = "--" + field.at("name").get<string>();
        if (!shown.contains(flag))
            p.fail("Missing option in --help: " + flag);
    });
}
}
