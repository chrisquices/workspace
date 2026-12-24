// @description List what users need to run the CLI using metadata.requirements.run in contract.yaml.

#include "project.hpp"

namespace cli {
void require_runtime_requirements_in_contract(Project &p) {
    const auto &doc = p.doc();
    if (!doc.data.contains(Json::json_pointer("/metadata/requirements/run")))
        p.fail("List what users need to run the CLI. Add metadata.requirements.run.", "contract.yaml", doc.line("/metadata/requirements/run"));
}
}
