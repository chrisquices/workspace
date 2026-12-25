#pragma once
#include "project.hpp"
#include "skill_directories.hpp"

namespace cli {
string bashSyntaxError(const Path &path);
}

namespace workspace {
std::string pythonSyntaxError(const Path &path);
}
