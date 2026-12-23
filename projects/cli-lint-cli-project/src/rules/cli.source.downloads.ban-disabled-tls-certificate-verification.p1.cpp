// @description Code that downloads files must not disable TLS certificate verification.

#include "project.hpp"

namespace cli {
void ban_disabled_tls_certificate_verification(Project &p) {
    p.scan(
        {R"re((?<![\w.-])curl(?=[ \t'"])(?:[^\n;|#&]|&(?!&))*?[ \t'"](?:--insecure|-[A-Za-z]*k[A-Za-z]*)(?=[\s'";|&]|$))re",
         R"re((?<![\w.-])wget(?=[ \t'"])(?:[^\n;|#&]|&(?!&))*?[ \t'"]--no-check-certificate\b)re",
         R"re((?:\b(?:requests|httpx|aiohttp|urllib3)\.(?:get|post|put|patch|head|delete|request|stream)\s*\(|\bhttpx\.(?:Async)?Client\s*\()[^()]*?\bverify\s*=\s*False\b)re",
         R"re(\bssl\._create_unverified_context\s*\()re",
         R"re((?i)\bCURLOPT_SSL_VERIFY(?:PEER|HOST)\s*,\s*(?:0L?|false)\b)re",
         R"re(\brejectUnauthorized\s*:\s*false\b)re"},
        "Enable certificate verification and configure a trusted CA if needed.", false);
}
}
