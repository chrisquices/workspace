// @description Explain what the CLI does in the README introduction using metadata.long_description in contract.yaml.

#include "project.hpp"

namespace cli {
void require_long_description_in_contract(Project &p) {
    const auto &doc = p.doc();
    if (!doc.data.contains(Json::json_pointer("/metadata/long_description")))
        p.fail("Explain what the CLI does in the README introduction. Add metadata.long_description.", "contract.yaml", doc.line("/metadata/long_description"));
}
}
