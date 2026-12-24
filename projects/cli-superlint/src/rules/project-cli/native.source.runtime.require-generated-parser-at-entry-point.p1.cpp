// @description Pass argc and argv to cli_contract::run in src/main.mm before invoking application logic.

#include "project.hpp"

namespace cli {
void require_generated_parser_at_entry_point(Project &p) {
    if (p.file("src/main.mm") &&
        !contains(read(p.root / "src/main.mm"), R"(\breturn\s+cli_contract::run\s*\(\s*argc\s*,\s*argv\s*,)"))
        p.fail("Return cli_contract::run(argc, argv, handler) from main.", "src/main.mm");
}
}
