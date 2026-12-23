// @description Do not use folded YAML values such as >, >- or >+ in contract.yaml.

#include "project.hpp"

namespace cli {
void ban_folded_yaml_values_inside_contract(Project &p) {
    for (int line : p.doc().folded)
        p.fail("Folded YAML value.", "contract.yaml", line);
}
}
