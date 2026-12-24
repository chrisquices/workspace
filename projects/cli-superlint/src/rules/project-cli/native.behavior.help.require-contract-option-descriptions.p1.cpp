// @description Help must show the contract description beside each listed option.
// @requires-contract

#include "project.hpp"

namespace cli {
void require_contract_option_descriptions(Project &p) {
    const auto &rows = p.section("Options");
    auto check = [&](string flag, const Json &option) {
        auto description = option.at("description").get<string>();
        for (const auto &row : rows) {
            auto names = flags(row);
            if (find(names.begin(), names.end(), flag) != names.end() && row.ends_with(description))
                return;
        }
        p.fail("Use the contract description for " + flag + " in --help: " + description);
    };
    auto document = resolve(p.doc().data);
    for (auto name : {"help", "describe"})
        if (document.at("commands").contains(name))
            check(string("--") + name, document.at("commands").at(name));
    for (const auto &item : document.at("options")) {
        if (item.contains("name"))
            check("--" + item.at("name").get<string>(), item);
        else
            for (const auto &field : item.at("options"))
                check("--" + field.at("name").get<string>(), field);
    }
}
}
