// @description The workspace root must contain a real directory named skills.

#include "skill_directories.hpp"

namespace workspace {
void require_skills_at_workspace_root(const Skills &index, const Report &report) {
    if (!index.present)
        report(index.root, "Create a skills directory at the workspace root.");
}
}
