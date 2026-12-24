// @description Unknown options must return a JSON unknown-option error and a null result.

#include "project.hpp"

namespace cli {
void require_json_response_for_unknown_options(Project &p) {
    for (const auto &flag : Strings{unknown, "--another-invalid-cli-project-option"})
        if (!errorResponse(p.call(flag).out, "unknown-option"))
            p.fail("Expected a null result and an unknown-option error with a message for " + flag + ".");
}
}
