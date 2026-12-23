// @description An unknown option must produce a JSON error response on standard output.

#include "project.hpp"

namespace cli {
void require_json_response_for_unknown_options(Project &p) {
    auto body = response(p.call(unknown).out);
    if (!body["error"].is_object() || body["error"].empty() || !body.contains("result") ||
        !body["result"].is_null())
        p.fail("Expected result set to null and a nonempty error object for " + unknown + ".");
}
}
