// @description Do not use folded YAML values such as >, >- or >+ in contract.yaml.
// @autofix

#include "project.hpp"

namespace cli {
void ban_folded_yaml_values_inside_contract(Project &p) {
    for (int line : p.doc().folded)
        p.fail("Folded YAML block changes how line breaks are read.", "contract.yaml", line,
               "Use a quoted string or a literal block and preserve the intended line breaks.");
}
}
