// @description JSON object keys must be unique within each object.

#include "skill_directories.hpp"

namespace workspace {
void manifests_json_ban_duplicate_keys(const Skills &index, const Report &report) {
    for (const auto &[path, manifest] : index.manifests)
        for (const auto &key : manifest.duplicates)
            report(path, "Duplicate JSON key in the same object: " + key);
}
}
