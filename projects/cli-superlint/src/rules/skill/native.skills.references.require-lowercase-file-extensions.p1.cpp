// @description All file extensions under a skill’s references folder must be lowercase.

#include "skill_routing.hpp"

namespace workspace {
void require_lowercase_file_extensions(const Skills &index, const Report &report) {
    for (const auto &[root, tree] : index.references) {
        for (const auto &[path, doc] : tree.files) {
            auto ext = path.extension().string();
            if (ext != lowercase(ext))
                report(path, "Change the extension to " + lowercase(ext) + " and update links.");
        }
    }
}
}
