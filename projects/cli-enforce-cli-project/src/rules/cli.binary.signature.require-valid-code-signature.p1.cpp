// @description The code signature of the dist executable must be valid for every architecture.

#include "project.hpp"

namespace cli {
void require_valid_code_signature(Project &p) {
    if (!validSignature(p.binary))
        p.fail("Code signature verification failed.", "", 0,
               "Sign the executable after embedding all resources.");
}
}
