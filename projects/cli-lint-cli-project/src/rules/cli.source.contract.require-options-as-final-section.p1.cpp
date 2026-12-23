// @description The last top-level section in contract.yaml must be options.
// @autofix

#include "project.hpp"

namespace cli {
void require_options_as_final_section(Project &p) {
    auto &d = p.doc();
    if (!d.data.is_object() || d.data.empty() || d.data.rbegin().key() != "options")
        p.fail("Options must be the last section.", "contract.yaml", d.line("/options"));
}
}
