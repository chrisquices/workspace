// @description In contract.yaml, start metadata with id, title and description in that order.
// @autofix

#include "project.hpp"

namespace cli {
void require_metadata_fields_in_id_title_description_order(Project &p) {
    auto &d = p.doc();
    Strings keys;
    if (d.data.contains("metadata"))
        for (auto &item : d.data["metadata"].items())
            keys.push_back(item.key());
    keys.resize(3);
    if (keys != Strings{"id", "title", "description"})
        p.fail("Metadata fields are missing or out of order.", "contract.yaml", d.line("/metadata"));
}
}
