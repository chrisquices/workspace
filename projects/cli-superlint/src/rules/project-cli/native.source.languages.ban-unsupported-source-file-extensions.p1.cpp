// @description Use .cpp for general C++ logic, .mm for Objective-C++ and Apple framework integration, .hpp for C++ headers and .metal for GPU shaders. Only cli-superlint may use .js and .php in src/rules/. Keep build helpers in src/tools and build.sh at the project root.

#include "project.hpp"

namespace cli {
void ban_unsupported_source_file_extensions(Project &p) {
    for (auto &f : p.files) {
        if (!f.regular || !f.path.starts_with("src/"))
            continue;
        Path path = f.path;
        if (p.root.filename() == "cli-superlint" && f.path.starts_with("src/rules/") &&
            (path.extension() == ".js" || path.extension() == ".php"))
            continue;
        if (!assetPath(f.path) && !f.path.starts_with("src/tools/") &&
            !languages.contains(path.extension()) && !dataExtensions.contains(path.extension()))
            p.fail(path.has_extension()
                       ? "Unsupported application file extension " + path.extension().string() + "."
                       : "Application file has no extension.",
                   f.path);
    }
}
}
