// @description Project files must contain their actual data instead of unresolved Git LFS pointers.

#include "project.hpp"

namespace cli {
void ban_unresolved_lfs_pointer_files(Project &p) {
    for (auto &f : p.files)
        if (f.regular && fs::file_size(p.root / f.path) < 1024 &&
            contains(
                p.text.contains(f.path) ? p.text.at(f.path) : read(p.root / f.path),
                R"re(^version https://(?:git-lfs|hawser)\.github\.com/spec/v1\r?\n(?:ext-[^\r\n]+\r?\n)*oid sha256:[0-9a-f]{64}\r?\nsize [0-9]+(?:\r?\n)?$)re"))
            p.fail("Unresolved LFS pointer.", f.path, 0, "Restore the actual file before packaging.");
}
}
