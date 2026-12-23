// @description URLs in source files must not contain passwords or tokens in the address or query string.

#include "project.hpp"

namespace cli {
void ban_credentials_inside_urls(Project &p) {
    p.credentials(
        {R"re(\b([a-zA-Z][\w+.-]*)://([^/\s?#"']+)([^\s#"'<>]*))re",
         R"re((?i)[?&](?:password|passwd|pwd|api[_-]?key|(?:auth|access|refresh|bearer)?[_-]?token|client[_-]?secret|secret[_-]?(?:access[_-]?)?key)=([^&#\s]+))re"},
        true);
}
}
