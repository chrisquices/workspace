// @description A built portfolio must contain a nonempty regular dist/index.html.

#include "project.hpp"

namespace cli {
void require_nonempty_built_index_html(Project &p) {
    if (!fs::exists(fs::symlink_status(p.root / "dist"))) return;
    const auto file = p.root / "dist/index.html";
    if (p.dir("dist") && fs::is_regular_file(fs::symlink_status(file))) {
        ifstream input(file);
        char first;
        if (input >> first) return;
    }
    p.fail("Build a nonempty dist/index.html using ./build.sh.", "dist/index.html");
}
}
