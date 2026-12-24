// @description Each CLI must bundle its own src/tools/generate_contract.py as a regular file.

#include "project.hpp"

namespace cli {
void require_local_contract_generator(Project &p) {
    const string path = "src/tools/generate_contract.py";
    if (!p.file(path))
        p.fail("Missing local contract generator.", path, 0, "Copy the identical generator from another CLI.");
}
}
