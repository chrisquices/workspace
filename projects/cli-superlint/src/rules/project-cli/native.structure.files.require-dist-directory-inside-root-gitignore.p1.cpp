// @description The root .gitignore must exclude the dist folder.
// @autofix

#include "project.hpp"

namespace cli {
void require_dist_directory_inside_root_gitignore(Project &p) { p.ignore(false); }
}
