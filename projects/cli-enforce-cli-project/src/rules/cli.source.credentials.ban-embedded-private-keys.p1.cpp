// @description Source files must not contain private key blocks.

#include "project.hpp"

namespace cli {
void ban_embedded_private_keys(Project &p) {
    p.source([&](auto &f, auto &s) {
        for (auto &m : matches(s, R"re(-----BEGIN (?:[A-Z0-9]+ )*PRIVATE KEY(?: BLOCK)?-----)re"))
            p.fail(p.rule->description, f.path, 1 + count(s.begin(), s.begin() + m.offset, '\n'),
                   "Remove the private key and rotate it if it was exposed.");
    });
}
}
