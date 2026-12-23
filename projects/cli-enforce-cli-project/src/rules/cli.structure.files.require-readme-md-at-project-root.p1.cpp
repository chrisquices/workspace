// @description The project root must contain a file named README.md.

#include "project.hpp"

namespace cli {
void require_readme_md_at_project_root(Project &p) { p.requireFile("README.md"); }
}
