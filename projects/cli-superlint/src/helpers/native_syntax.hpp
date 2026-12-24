#pragma once
#include <string>
struct Syntax {
    int objc = 0, frameworkLine = 0;
    std::string framework;
};
Syntax inspectSyntax(const std::string &path, const std::string &source);
