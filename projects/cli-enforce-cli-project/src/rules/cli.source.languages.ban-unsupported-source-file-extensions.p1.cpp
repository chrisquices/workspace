// @description Use .cpp for general C++ logic, .mm for Objective-C++ and Apple framework integration, .hpp for C++ headers and .metal for GPU shaders. Keep build scripts in src/tools.

#include "project.hpp"

namespace cli {
void ban_unsupported_source_file_extensions(Project &p) {
    static const Names allowed = {".cpp", ".mm", ".hpp", ".metal", ".json", ".yaml", ".yml", ".txt", ".md"};
    for (auto &f : p.files) {
        if (!f.regular || !f.path.starts_with("src/"))
            continue;
        Path path = f.path;
        static const Names excluded = {"img", "tools", "models", "runtimes"};
        if (!excluded.contains(*next(path.begin())) && !allowed.contains(path.extension()))
            p.fail(path.has_extension()
                       ? "Unsupported application file extension " + path.extension().string() + "."
                       : "Application file has no extension.",
                   f.path);
    }
}
}
