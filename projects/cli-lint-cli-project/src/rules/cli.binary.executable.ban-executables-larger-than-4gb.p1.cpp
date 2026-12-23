// @description The final executable in dist must not exceed 4 GB (4,000,000,000 bytes).

#include "project.hpp"

namespace cli {
void ban_executables_larger_than_4gb(Project &p) {
    auto bytes = fs::file_size(p.binary);
    if (bytes > maxBinaryBytes)
        p.fail("Executable is " + to_string(bytes) + " bytes. The limit is " + to_string(maxBinaryBytes) +
                   " bytes.",
               "", 0, "Reduce bundled assets or dependencies and rebuild.");
}
}
