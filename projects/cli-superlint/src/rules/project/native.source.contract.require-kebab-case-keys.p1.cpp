// @description Use lowercase kebab-case for every mapping key in contract.yaml.
// @autofix

#include "project.hpp"

namespace cli {
void require_kebab_case_keys(Project &p) {
    const auto &doc = p.doc();
    for (const auto &key : doc.invalidKeys) {
        string hint = "Use lowercase words separated by hyphens.";
        if (!key.replacement.empty()) {
            if (doc.keyCollision == key.replacement)
                hint = "Renaming would duplicate '" + key.replacement + "'. Resolve the conflicting keys manually.";
            else
                hint = "Rename this key to '" + key.replacement + "'.";
        }
        p.fail("Expected a kebab-case key, got '" + key.name + "'.", "contract.yaml", key.line, hint);
    }
}
}
