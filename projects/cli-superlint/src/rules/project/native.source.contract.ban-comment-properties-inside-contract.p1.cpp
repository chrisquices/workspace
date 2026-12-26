// @description No mapping in contract.yaml may contain a $comment property.

#include "project.hpp"

namespace cli {
void ban_comment_properties_inside_contract(Project &p) {
    for (int line : p.doc().properties)
        p.fail("Remove the $comment property.", "contract.yaml", line);
}
}
