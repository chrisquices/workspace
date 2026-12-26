// @description Keep metadata and its requirements in the project schema's declared order.
// @autofix

#include "project.hpp"

namespace cli {
void require_metadata_fields_in_order(Project &p) {
    const auto &doc = p.doc();
    const auto &meta = projectSchema().at("properties").at("metadata");
    auto check = [&](const string &path, const Json &schema) {
        Json::json_pointer pointer(path);
        if (!doc.data.contains(pointer) || !doc.data.at(pointer).is_object()) return;
        const auto &fields = doc.data.at(pointer);
        const auto order = schema.at("required").get<Strings>();
        for (const auto &key : order)
            if (!fields.contains(key)) return;
        auto field = fields.begin();
        for (const auto &key : order) {
            if (field.key() != key) {
                p.fail("Expected " + path + " fields in this order: " + join(order) + ".",
                       "contract.yaml", doc.line(path + "/" + field.key()));
                return;
            }
            ++field;
        }
    };
    check("/metadata", meta);
    check("/metadata/requirements", meta.at("properties").at("requirements"));
}
}
