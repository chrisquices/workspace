// @description Symbolic links in the project must resolve to existing targets without forming loops.

#include "project.hpp"

namespace cli {
void ban_broken_symbolic_links(Project &p) {
    for (auto &f : p.files)
        if (f.link) {
            error_code ec;
            auto path = p.root / f.path;
            if (!fs::exists(path, ec)) {
                if (ec && ec != errc::too_many_symbolic_link_levels)
                    throw runtime_error(ec.message());
                p.fail("Invalid symbolic link to " + fs::read_symlink(path).string() + ".", f.path);
            }
        }
}
}
