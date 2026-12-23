// @description Manifests and lockfiles must contain a JSON object at the root.

#include "skill_directories.hpp"

namespace workspace {
void manifests_json_require_object_root(const Skills &index, const Report &report) {
    for (const auto &[path, manifest] : index.manifests)
        if (manifest.error.empty() && !manifest.object)
            report(path, "Use a JSON object at the root.");
}
}
