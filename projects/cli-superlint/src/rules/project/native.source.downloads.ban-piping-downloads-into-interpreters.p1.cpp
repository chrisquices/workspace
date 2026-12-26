// @description Do not pipe curl or wget output directly into a shell or another interpreter.

#include "project.hpp"

namespace cli {
void ban_piping_downloads_into_interpreters(Project &p) {
    p.scan(
        {R"re((?:(?<![\w.-])curl(?=[ \t'"])|(?<![\w.-])wget(?=[ \t'"]))(?:[^\n;|#&]|&(?!&))*?\|(?!\|)\s*(?:(?:sudo|env)\s+)*(?:(?:/[\w.-]+)+/)?(?:sh|bash|zsh|dash|ksh|fish|python(?:[23](?:\.\d+)?)?|ruby|perl|node|php|pwsh)(?![\w.-]))re"},
        "Download the script, verify its integrity, then run it separately.", false);
}
}
