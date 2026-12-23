#include "skill_directories.hpp"
#include <iostream>
#include <set>

namespace workspace {
struct Rule {
    void (*check)(const Skills &, const Report &);
    bool (*fix)(const Path &);
};
}
#include "rules.hpp"

int main(int argc, char **argv) try {
    using namespace workspace;
    if (argc == 2 && std::string_view(argv[1]) == "--help") {
        std::cout << "Usage: enforce-workspace --workspace <folder>\n";
        return 0;
    }
    if (argc != 3 || std::string_view(argv[1]) != "--workspace") {
        std::cerr << "Usage: enforce-workspace --workspace <folder>\n";
        return 2;
    }
    auto root = fs::canonical(argv[2]);
    Skills index(root);
    size_t fixed = 0, violations = 0;
    for (auto &rule : rules) {
        if (!rule.fix)
            continue;
        std::set<Path> paths;
        rule.check(index, [&](const Path &path, const std::string &) { paths.insert(path); });
        for (auto &path : paths)
            fixed += rule.fix(path);
    }
    if (fixed)
        index = Skills(root);
    for (auto &rule : rules)
        rule.check(index, [&](const Path &path, const std::string &message) {
            std::cerr << path.lexically_relative(root).string() << "  " << message << '\n';
            ++violations;
        });
    std::cout << fixed << " fixed | " << violations << " violations\n";
    return violations ? 1 : 0;
} catch (const std::exception &error) {
    std::cerr << error.what() << '\n';
    return 2;
}
