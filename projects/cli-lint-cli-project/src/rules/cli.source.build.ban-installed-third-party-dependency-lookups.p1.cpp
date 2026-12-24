// @description Build scripts must not look up locally installed third-party dependencies.

#include "project.hpp"

namespace cli {
void ban_installed_third_party_dependency_lookups(Project &p) {
    // Match bare tool names only. Explicit paths can point into the build's staging directory.
    const string tool =
        R"re((?!(?:clang(?:\+\+)?|cc|c\+\+|gcc|g\+\+|ld|ar|as|ranlib|nm|strip|libtool|lipo|otool|)re"
        R"re(install_name_tool|dsymutil|codesign|security|xcrun|xcodebuild|xcode-select|swiftc|make|)re"
        R"re(git|metal|metallib|swift|plutil|ditto|hdiutil|pkgutil|sw_vers|sysctl|arch|uname|env|)re"
        R"re(sh|bash|zsh|perl|ruby|python(?:3(?:\.\d+)?)?|pip(?:3(?:\.\d+)?)?|curl|tar|unzip|zip|gzip|gunzip|bzip2|xz|)re"
        R"re(shasum|openssl|cksum|md5|base64|awk|sed|grep|find|xargs|sort|cut|tr|)re"
        R"re(head|tail|cat|wc|uniq|diff|cmp|file|stat|readlink|realpath|dirname|basename|mktemp|mkdir|rmdir|)re"
        R"re(touch|rm|cp|mv|ln|chmod|ls|date|echo|printf|test|true|false)(?![\w.+-]))[a-zA-Z0-9_][\w.+-]*)re";
    // Require a command position so installation hints and lists of package names stay out.
    const string shell =
        R"re((?m)(?:^|[;&|(`]|\b(?:if|then|elif|while|until|do)\h+)\h*(?:!\h+)?(?:sudo\h+)?(?:command\h+(?!-v))?\K)re";
    const string lookup = R"re((?:command\h+-v|which)\h+(?:--\h+)?['"]?)re";
    const string host = R"re((?:brew|pkg-config|pkgconf))re";
    p.scan(
        {R"re(/(?:opt/homebrew|usr/local/(?:Cellar|Homebrew|opt|Caskroom))(?![\w.-])|\bHOMEBREW_(?:PREFIX|CELLAR)\b)re",
         shell + host + R"re((?=\s|[;|&)`]|$))re",
         R"re(\b(?:subprocess\.)?(?:run|call|check_call|check_output|Popen|system|popen)\s*\(\s*[(\[]?\s*['"])re" +
             host + R"re((?=['"]|\s))re",
         shell + lookup + tool + R"re((?=['"\s;|&)<>`]|$))re",
         R"re(\b(?:shutil\.)?which\s*\(\s*['"])re" + tool + R"re(['"]\s*(?:\)|,\s*mode\s*=))re",
         R"re(\bfor\s+(\w+)\s+in\s*[(\[][^)\]]*?['"])re" + tool +
             R"re(['"][^)\]]*[)\]]\s+if\s+(?:not\s+)?(?:shutil\.)?which\s*\(\s*\1\s*\))re",
         R"re(\bfor\h+(\w+)\h+in\h++(?=(?:['"\w.+-]++\h++)*['"]?)re" + tool +
             R"re(['"]?(?=[;\s]))(?:['"\w.+-]++\h*+)++(?:;|\n)\s*do\s+)re" + lookup + R"re(\$\{?\1\b)re"},
        "Pin and fetch the dependency during the build and use its staged path.", false, true);
}
}
