// @description Source files must not hardcode passwords, API keys or tokens in assignments or authorization headers.

#include "project.hpp"

namespace cli {
void ban_hardcoded_credentials(Project &p) {
    p.credentials(
        {R"re((?i)\b(?:[\w-]+[_-])?(?:password|passwd|pwd|api[_-]?key|(?:auth|access|refresh|bearer)?[_-]?token|client[_-]?secret|secret[_-]?(?:access[_-]?)?key)\b["']?[ \t]*(?::=|=|:)\s*["']([^"'\r\n]+)["'])re",
         R"re((?i)(?m)^[ \t]*#\s*define\s+(?:[\w-]+_)?(?:password|passwd|pwd|api[_-]?key|(?:auth|access|refresh|bearer)?[_-]?token|client[_-]?secret|secret[_-]?(?:access[_-]?)?key)\s+["']([^"'\r\n]+)["'])re",
         R"re((?i)(?m)^[ \t]*(?:export[ \t]+)?(?:[\w-]+_)?(?:password|passwd|pwd|api[_-]?key|(?:auth|access|refresh|bearer)?[_-]?token|client[_-]?secret|secret[_-]?(?:access[_-]?)?key)=([^\s"'$;#]+))re",
         R"re((?i)\bAuthorization["']?\s*:\s*["']?(?:Basic|Bearer)\s+([^\s"'\r\n]+))re"},
        false);
}
}
