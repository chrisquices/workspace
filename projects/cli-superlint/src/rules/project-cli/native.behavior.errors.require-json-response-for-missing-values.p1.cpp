// @description A missing option value must return a JSON invalid-options error and a null result.
// @requires-contract

#include "project.hpp"

namespace cli {
void require_json_response_for_missing_values(Project &p) {
    auto flag = missingValueFlag(p);
    if (!errorResponse(p.call(flag).out, "invalid-options"))
        p.fail("Expected a null result and an invalid-options error with a message for " + flag + ".");
}
}
