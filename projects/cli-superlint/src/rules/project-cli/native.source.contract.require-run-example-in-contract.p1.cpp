// @description Include at least one concrete run example in contract.yaml.

#include "project.hpp"

namespace cli {
void require_run_example_in_contract(Project &p) {
    const auto &doc = p.doc();
    if (doc.data.contains("examples") && doc.data.at("examples").is_array())
        for (const auto &sample : doc.data.at("examples"))
            if (sample.is_object() && sample.value("command", Json(nullptr)) == "run")
                return;
    p.fail("Add an example with command: run.", "contract.yaml", doc.line("/examples"));
}
}
