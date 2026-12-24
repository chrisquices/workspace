// @description List at least one technology badge for the README using metadata.tech_stack in contract.yaml.

#include "project.hpp"

namespace cli {
void require_technology_badges_in_contract(Project &p) {
    const auto &doc = p.doc();
    if (!doc.data.contains(Json::json_pointer("/metadata/tech_stack")))
        p.fail("List at least one technology badge for the README. Add metadata.tech_stack.", "contract.yaml", doc.line("/metadata/tech_stack"));
}
}
