// @description Redirected --help output must not contain terminal escape sequences on standard output or standard error.

#include "project.hpp"

namespace cli {
void ban_ansi_escape_sequences_in_redirected_help_output(Project &p) {
    auto &out = p.call();
    for (auto *stream : {&out.out, &out.err})
        if (contains(*stream,
                     R"re(\x1b|(?:^|[^\xc2-\xf4])[\x90\x98\x9b\x9d-\x9f]|\xc2[\x90\x98\x9b\x9d-\x9f])re"))
            p.fail("Disable terminal escapes when help is redirected.");
}
}
