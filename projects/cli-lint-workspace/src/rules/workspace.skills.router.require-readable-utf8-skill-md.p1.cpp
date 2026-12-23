// @description Every existing SKILL.md at a skill root must be readable as UTF-8.

#include "skill_directories.hpp"

namespace workspace {
void require_readable_utf8_skill_md(const Skills &index, const Report &report) {
    for (const auto &[path, document] : index.documents)
        if (!document)
            report(path, "Check read permissions and save SKILL.md as valid UTF-8.");
}
}
