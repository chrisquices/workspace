// @description The final executable in dist must not exceed 4 GB (4,000,000,000 bytes).

#include "project.hpp"

namespace cli {
void ban_executables_larger_than_4gb(Project &p) {
    if (fs::file_size(p.binary) > 4000000000ULL)
        p.fail("The executable exceeds 4 GB.");
}
}
