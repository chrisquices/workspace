// @description The dist executable may search for libraries only in system locations or relative to the executable or loader.

#include "project.hpp"

namespace cli {
void ban_external_library_search_paths(Project &p) {
    const Strings allowed = {"/usr/lib", "/System/Library", "@executable_path", "@loader_path"};
    for (auto &s : p.architectures())
        for (auto &path : s.search) {
            Path search(path);
            if (none_of(allowed.begin(), allowed.end(),
                        [&](auto &base) { return path == base || path.starts_with(base + "/"); }) ||
                find(search.begin(), search.end(), "..") != search.end())
                p.fail(s.arch + " searches " + path);
        }
}
}
