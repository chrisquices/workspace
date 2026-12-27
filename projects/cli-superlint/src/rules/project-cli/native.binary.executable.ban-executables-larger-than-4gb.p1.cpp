// @description The final executable in dist must not exceed the 32-bit Mach-O offset budget (4,294,967,295 bytes).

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
