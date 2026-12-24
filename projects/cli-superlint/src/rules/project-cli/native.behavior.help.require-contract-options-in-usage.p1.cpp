// @description Usage must show common options in contract order.
// @requires-contract

#include "project.hpp"

namespace cli {
void require_contract_options_in_usage(Project &p) {
    istringstream usage(join(p.section("Usage"), " "));
    string word;
    for (const auto &field : p.doc().data.at("options")) {
        if (!field.contains("name"))
            continue;
        string flag = "--" + field.at("name").get<string>();
        while (usage >> word && !word.starts_with("--")) {}
        if (!usage || word != flag) {
            p.fail("Expected " + flag + " next in the Usage section.");
            return;
        }
    }
}
}
