// @description Require a regular README.md directly inside the project.

#include "project.hpp"

namespace cli {
void require_readme_md_at_project_root(Project &p) { p.requireFile("README.md"); }
}
