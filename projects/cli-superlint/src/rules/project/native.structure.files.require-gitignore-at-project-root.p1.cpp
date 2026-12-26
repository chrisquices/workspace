// @description Require a regular .gitignore directly inside the project.
// @autofix

#include "project.hpp"

namespace cli {
void require_gitignore_at_project_root(Project &p) { p.requireFile(".gitignore"); }
}
