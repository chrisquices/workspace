// @description The only files allowed at the project root are .gitignore, build.sh, contract.yaml and README.md.

#include "project.hpp"

namespace cli {
void ban_unexpected_files_at_project_root(Project &p) {
    for (auto &f : p.files)
        if (!f.directory && Path(f.path).parent_path().empty() && (!f.regular || !rootFiles.contains(f.path)))
            p.fail("Unexpected file.", f.path);
}
}
