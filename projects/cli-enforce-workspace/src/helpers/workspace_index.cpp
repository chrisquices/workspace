#include "workspace_index.hpp"
#include <mach-o/dyld.h>
#include <sys/wait.h>
#include <unistd.h>

namespace workspace {
bool refreshIndex(const Path &file, bool checkOnly) {
    // Execute the installed workflow, never a script supplied by the target workspace.
    uint32_t size = 0;
    _NSGetExecutablePath(nullptr, &size);
    std::vector<char> buffer(size);
    if (_NSGetExecutablePath(buffer.data(), &size))
        throw std::runtime_error("Cannot locate enforce-workspace");
    auto base = fs::canonical(buffer.data()).parent_path();
    auto script = base / "../../../workflows/generate-workspace-index/generate.py";
    auto root = file.parent_path();
    pid_t child = fork();
    if (!child) {
        execlp("python3", "python3", "-I", script.c_str(), "--workspace", root.c_str(),
               checkOnly ? "--check" : nullptr, nullptr);
        _exit(127);
    }
    int status;
    if (child < 0 || waitpid(child, &status, 0) != child || !WIFEXITED(status))
        throw std::runtime_error("Cannot run generate-workspace-index");
    if (checkOnly && WEXITSTATUS(status) == 3)
        return false;
    if (WEXITSTATUS(status))
        throw std::runtime_error("Workspace index generation failed");
    return true;
}
}
