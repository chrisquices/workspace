// @description The first line of build.sh at the project root must be exactly #!/bin/bash.

#include "project.hpp"

namespace cli {
void require_bash_shebang_in_build_sh(Project &p) {
    if (!p.file("build.sh"))
        return;
    ifstream script(p.root / "build.sh");
    string first;
    if (!getline(script, first) || first != "#!/bin/bash")
        p.fail("Start build.sh with #!/bin/bash.", "build.sh", 1);
}
}
