// @description Download commands and calls must not use unencrypted HTTP URLs.

#include "project.hpp"

namespace cli {
void ban_downloads_over_http(Project &p) {
    p.scan(
        {R"re((?i)(?:(?<![\w.-])curl(?=[ \t'"])|(?<![\w.-])wget(?=[ \t'"])|\bgit\s+clone\b|\bpip3?\s+install\b|\bfile\s*\(\s*DOWNLOAD\b)(?:[^\n;|#&]|&(?!&))*?[ \t'"=]http://)re",
         R"re((?i)(?:\b(?:requests|httpx|aiohttp|urllib3)\.(?:get|post|put|patch|head|delete|request|stream)\s*\(|\b(?:download|fetch|urlopen|urlretrieve|Request)\s*\()[^()]*?['"]http://)re"},
        "Use an HTTPS URL for downloads.", false);
}
}
