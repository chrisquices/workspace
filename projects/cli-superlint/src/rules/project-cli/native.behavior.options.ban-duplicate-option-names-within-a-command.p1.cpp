// @description In --help, each command may list an option only once, including global options.

#include "project.hpp"

namespace cli {
void ban_duplicate_option_names_within_a_command(Project &p) {
    Names common, current;
    bool group = false;
    for (auto &row : p.section("Options")) {
        if (row.starts_with("When --operation \"")) {
            current = common;
            group = true;
        }
        for (auto &flag : flags(row))
            if (!(group ? current : common).insert(flag).second)
                p.fail("Declare " + flag + " only once per command.");
    }
}
}
