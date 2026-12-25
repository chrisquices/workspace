// @description A positional argument must return an invalid-options error and a null result.

#include "project.hpp"

namespace cli {
void require_json_response_for_positional_arguments(Project &p) {
    if (!errorResponse(p.call(positional).out, "invalid-options"))
        p.fail("Expected a null result and an invalid-options error with a message for a positional argument.");
}
}
