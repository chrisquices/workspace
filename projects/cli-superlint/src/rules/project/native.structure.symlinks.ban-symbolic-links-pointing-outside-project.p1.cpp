// @description Symbolic links in the project must resolve to paths inside the project folder.

#include "project.hpp"

namespace cli {
void ban_symbolic_links_pointing_outside_project(Project &p) {
    for (auto &f : p.files)
        if (f.link) {
            auto path = p.root / f.path;
            auto target = fs::read_symlink(path);
            error_code ec;
            auto absolute = fs::weakly_canonical(path.parent_path() / target, ec);
            if (ec == errc::too_many_symbolic_link_levels)
                continue;
            if (ec)
                throw runtime_error(ec.message());
            auto relative = absolute.lexically_relative(p.root);
            if (relative.empty() || *relative.begin() == "..")
                p.fail("Invalid symbolic link to " + target.string() + ".", f.path);
        }
}
}
