// @description The contract ID must be urn:<project-folder>:contract, including the project prefix.

#include "project.hpp"

namespace cli {
void require_id_to_match_project_folder(Project &p) {
    const auto &doc = p.doc();
    const Json::json_pointer path("/metadata/id");
    const string expected = "urn:" + p.root.filename().string() + ":contract";
    if (doc.data.contains(path) && doc.data.at(path) != expected)
        p.fail("Set metadata.id to " + expected, "contract.yaml", doc.line(path.to_string()));
}
}
