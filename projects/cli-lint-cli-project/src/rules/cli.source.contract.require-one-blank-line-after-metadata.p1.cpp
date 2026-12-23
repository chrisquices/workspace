// @description Leave exactly one empty line between metadata and the next section in contract.yaml.
// @autofix

#include "project.hpp"

namespace cli {
void require_one_blank_line_after_metadata(Project &p) {
    auto &d = p.doc();
    auto rows = lines(d.text);
    bool next = false;
    for (auto &entry : d.data.items()) {
        if (next) {
            int index = d.keyLines.at("/" + entry.key()) - 1;
            if (index < 2 || !rows.at(index - 1).empty() || trim(rows.at(index - 2)).empty())
                p.fail("Expected one blank line after metadata.", "contract.yaml", index + 1);
            return;
        }
        next = entry.key() == "metadata";
    }
}
}
