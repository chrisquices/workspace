// @description The project root must contain a file named .gitignore.
// @autofix

#include "project.hpp"

namespace cli {
void require_gitignore_at_project_root(Project &p) { p.requireFile(".gitignore"); }
}
