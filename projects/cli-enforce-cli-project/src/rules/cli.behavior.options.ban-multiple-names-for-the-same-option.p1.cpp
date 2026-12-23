// @description Each CLI option must have one name, including --help.

#include "project.hpp"

namespace cli {
void ban_multiple_names_for_the_same_option(Project &p) {
    for (auto &row : p.section("Options")) {
        auto list = flags(row);
        if (Names(list.begin(), list.end()).size() > 1)
            p.fail("Declare only one name per option: " + row);
    }
    for (auto &arg : Strings{"-h", "--h", "-help"})
        if (!p.call(arg).status)
            p.fail("The CLI accepted " + arg + " as an alias.");
}
}
