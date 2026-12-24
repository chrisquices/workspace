// @description In the Options section of --help, document one name per option.

#include "project.hpp"

namespace cli {
void ban_multiple_names_for_the_same_option(Project &p) {
    for (auto &row : p.section("Options")) {
        auto list = flags(row);
        if (Names(list.begin(), list.end()).size() > 1)
            p.fail("Declare only one name per option: " + row);
    }
}
}
