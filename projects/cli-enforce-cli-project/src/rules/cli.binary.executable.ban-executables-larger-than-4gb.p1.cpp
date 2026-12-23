// @description The final executable in dist must not exceed 4 GB (4,000,000,000 bytes).

#include "project.hpp"

namespace cli {
void ban_executables_larger_than_4gb(Project &p) {
    auto bytes = fs::file_size(p.binary);
    if (bytes > 4000000000ULL)
        p.fail("Executable is " + to_string(bytes) + " bytes. The limit is 4000000000 bytes.", "", 0,
               "Reduce bundled assets or dependencies and rebuild.");
}
}
