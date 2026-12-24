// @description Explain how to install the CLI using metadata.how-to-install in contract.yaml.

#include "project.hpp"

namespace cli {
void require_installation_instructions_in_contract(Project &p) {
    const auto &doc = p.doc();
    if (!doc.data.contains(Json::json_pointer("/metadata/how-to-install")))
        p.fail("Explain how to install the CLI. Add metadata.how-to-install.", "contract.yaml", doc.line("/metadata/how-to-install"));
}
}
