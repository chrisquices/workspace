// @description Manifests and lockfiles must contain valid JSON.

#include "skill_directories.hpp"

namespace workspace {
void manifests_json_require_valid_json(const Skills &index, const Report &report) {
    for (const auto &[path, manifest] : index.manifests)
        if (!manifest.error.empty())
            report(path, "Restore readable UTF-8 JSON. " + manifest.error);
}
}
