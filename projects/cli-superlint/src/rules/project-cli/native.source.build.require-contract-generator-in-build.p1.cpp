// @description Run the bundled contract generator during the CLI build to produce contract.hpp.

#include "project.hpp"

namespace cli {
void require_contract_generator_in_build(Project &p) {
    bool invoked = false;
    p.source([&](const File &file, const string &source) {
        if (file.path == "build.sh")
            invoked |= contains(source, R"((?m)^[^#\n]*\bpython3?\s+(?:-\w+\s+)*["']?(?:\./)?src/tools/generate_contract\.py\b)");
        if (file.path == "src/tools/build.py")
            invoked |= contains(source, R"((?m)^\h*from generate_contract import generate\b)") &&
                       contains(source, R"((?m)^\h*generate\()");
    }, false, true);
    if (!invoked)
        p.fail("Invoke src/tools/generate_contract.py from build.sh or src/tools/build.py.", "build.sh");
}
}
