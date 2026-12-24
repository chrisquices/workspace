// @description List what users need to build the CLI from source using metadata.requirements.build in contract.yaml.

#include "project.hpp"

namespace cli {
void require_build_requirements_in_contract(Project &p) {
    const auto &doc = p.doc();
    if (!doc.data.contains(Json::json_pointer("/metadata/requirements/build")))
        p.fail("List what users need to build the CLI from source. Add metadata.requirements.build.", "contract.yaml", doc.line("/metadata/requirements/build"));
}
}
