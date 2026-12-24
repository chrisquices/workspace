// @description Do not use YAML comments in contract.yaml. Hash signs inside values are allowed.

#include "project.hpp"

namespace cli {
void ban_yaml_comments_inside_contract(Project &p) {
    for (int line : p.doc().comments)
        p.fail("Remove the YAML comment.", "contract.yaml", line);
}
}
