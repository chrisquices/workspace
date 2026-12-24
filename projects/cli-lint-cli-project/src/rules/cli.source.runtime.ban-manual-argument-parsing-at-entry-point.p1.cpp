// @description Only declare and forward argc and argv in src/main.mm. Read CLI arguments from the generated interface.

#include "project.hpp"

namespace cli {
void ban_manual_argument_parsing_at_entry_point(Project &p) {
    if (!p.file("src/main.mm"))
        return;
    auto source = read(p.root / "src/main.mm");
    for (const auto &m : matches(source, R"((?s)//[^\n]*|/\*.*?\*/|\bmain\s*\([^)]*\)|cli_contract::run\s*\(\s*argc\s*,\s*argv\s*,)"))
        fill_n(source.begin() + m.offset, m.groups[0].size(), ' ');
    if (contains(source, R"(\b(?:argc|argv|getopt|getopt_long|_NSGetArgv)\b)"))
        p.fail("Remove manual argument handling from the entry point.", "src/main.mm");
}
}
