// @description The CLI must not install packages at runtime.

#include "project.hpp"

namespace cli {
void ban_installing_packages_at_runtime(Project &p) {
    p.scan(
        {R"re((?<![\w.-])(?:brew|pip(?:[23](?:\.\d+)?)?|pipx|npm|pnpm|yarn|bun|uv|cargo|conda|apt(?:-get)?|dnf|yum|gem|composer)(?:[ \t]+|["']\s*,\s*["'])(?:--?[\w=-]+(?:[ \t]+|["']\s*,\s*["']))*install\b)re",
         R"re((?<![\w.-])(?:npm|pnpm|yarn|bun|uv|cargo)(?:[ \t]+|["']\s*,\s*["'])(?:add|i|ci)\b)re"},
        "Install dependencies at build time and bundle what the CLI needs.", true);
}
}
