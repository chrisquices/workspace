// @description The first line of contract.yaml must be exactly "metadata:".
// @autofix

#include "project.hpp"

namespace cli {
void require_metadata_on_first_line(Project &p) {
    if (!p.doc().text.starts_with("metadata:\n") && !p.doc().text.starts_with("metadata:\r\n"))
        p.fail("Expected metadata: on the first line.", "contract.yaml", 1);
}
}
