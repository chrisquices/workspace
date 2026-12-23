#include "skill_directories.hpp"
#import <Foundation/Foundation.h>
#include "contract.hpp"
#include <nlohmann/json.hpp>
#include <unistd.h>
#include <iostream>
#include <set>

namespace workspace {
struct Rule {
    void (*check)(const Skills &, const Report &);
    bool (*fix)(const Path &);
};
}
#include "rules.hpp"

using Json = nlohmann::ordered_json;

static int respond(const std::string &text, int status) {
    auto output = [[NSFileHandle alloc] initWithFileDescriptor:STDOUT_FILENO closeOnDealloc:NO];
    [output writeData:[NSData dataWithBytes:text.data() length:text.size()]];
    return status;
}

static int failure(const std::string &id, const std::string &message, int status) {
    Json body = {{"result", nullptr}, {"error", {{"id", id}, {"message", message}}}};
    return respond(body.dump(2, ' ', false, Json::error_handler_t::replace) + "\n", status);
}

static int command(int argc, char **argv) {
    using namespace workspace;
    if (argc == 2 && std::string_view(argv[1]) == "--describe")
        return respond(std::string(contractJson) + "\n", 0);
    if (argc == 2 && std::string_view(argv[1]) == "--help") {
        auto contract = Json::parse(contractJson);
        const auto &meta = contract.at("metadata");
        return respond(meta.at("title").get<std::string>() + "\n" +
            meta.at("description").get<std::string>() +
            "\n\nUsage\n  lint-workspace --workspace <folder>\n\nOptions\n"
            "  --help  Show the available options.\n"
            "  --describe  Export the machine-readable contract.\n"
            "  --workspace <folder>  " + contract.at("options").at(0).at("description").get<std::string>() +
            "\n\nExamples\n  lint-workspace --workspace \"/path/to/workspace\"\n", 0);
    }
    for (int i = 1; i < argc; ++i) {
        std::string arg = argv[i];
        if (arg.starts_with("-") && arg != "--workspace" && arg != "--help" && arg != "--describe")
            return failure("unknown-option", "Unknown option '" + arg + "'. Run --help for usage.", 2);
    }
    if (argc != 3 || std::string_view(argv[1]) != "--workspace" || !*argv[2] || *argv[2] == '-')
        return failure("invalid-options", "Expected --workspace followed by a workspace folder.", 2);
    auto root = fs::canonical(argv[2]);
    if (!fs::is_directory(root))
        return failure("unreadable-input", "Expected a workspace directory.", 3);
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
    return respond(std::to_string(fixed) + " fixed | " + std::to_string(violations) + " violations\n",
                   violations ? 1 : 0);
}

int main(int argc, char **argv) {
    @autoreleasepool {
        try {
            return command(argc, argv);
        } catch (const std::filesystem::filesystem_error &error) {
            return failure("unreadable-input", error.what(), 3);
        } catch (const std::exception &error) {
            return failure("internal-error", error.what(), 1);
        }
    }
}
