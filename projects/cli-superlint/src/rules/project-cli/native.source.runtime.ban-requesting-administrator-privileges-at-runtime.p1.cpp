// @description The CLI must not request administrator privileges while it runs.

#include "project.hpp"

namespace cli {
void ban_requesting_administrator_privileges_at_runtime(Project &p) {
    p.scan(
        {R"re((?m)(?:^[ \t]*|["'`]|[;|&(=][ \t]*)(?:/usr/(?:local/)?bin/)?(?:sudo|doas|pkexec)(?=[ \t"']))re",
         R"re((?i)\bwith\s+administrator\s+privileges\b)re",
         R"re(\bAuthorizationExecuteWithPrivileges\s*\()re"},
        "Run with the caller's permissions and use user-writable paths.", true);
}
}
