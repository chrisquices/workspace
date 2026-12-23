// @description Running --describe must print the complete contract.yaml document as JSON.
// @requires-contract

#include "project.hpp"

namespace cli {
void require_contract_as_json(Project &p) {
    if (nlohmann::json(response(p.call("--describe").out)) != nlohmann::json(p.doc().data))
        p.fail("--describe must return the complete contents of contract.yaml as JSON.");
}
}
