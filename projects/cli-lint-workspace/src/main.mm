#include "skill_directories.hpp"
#import <Foundation/Foundation.h>
#include "contract.hpp"
#include <nlohmann/json.hpp>
#include <unistd.h>
#include <sstream>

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

static std::string display(const Json &value) {
    auto quoted = value.dump(-1, ' ', false, Json::error_handler_t::replace);
    return quoted.substr(1, quoted.size() - 2);
}

static int failure(const std::string &id, const std::string &message, int status) {
    if (isatty(STDOUT_FILENO))
        return respond(id + ": " + display(message) + "\n", status);
    Json body = {{"result", nullptr}, {"error", {{"id", id}, {"message", message}}}};
    return respond(body.dump(2, ' ', false, Json::error_handler_t::replace) + "\n", status);
}

static int command(const cli_contract::Input &input) {
    using namespace workspace;
    auto root = fs::canonical(input.workspace());
    if (!fs::is_directory(root))
        return failure("unreadable-input", "Expected a workspace directory.", 3);
    Skills index(root);
    Json result = {{"workspace", root.string()}, {"fixed", Json::array()},
                   {"violations", Json::array()}, {"errors", Json::array()}};
    auto record = [&](const char *category, const Path &path, const std::string &message) {
        result.at(category).push_back({{"path", path.lexically_relative(root).string()}, {"message", message}});
    };
    for (auto &rule : rules) {
        if (!rule.fix)
            continue;
        std::map<Path, std::string> paths;
        rule.check(index, [&](const Path &path, const std::string &message) { paths.emplace(path, message); });
        for (const auto &[path, message] : paths) {
            try {
                if (rule.fix(path))
                    record("fixed", path, message);
            } catch (const fs::filesystem_error &error) {
                record("errors", path, error.what());
            }
        }
    }
    if (!result.at("fixed").empty())
        index = Skills(root);
    for (auto &rule : rules)
        rule.check(index, [&](const Path &path, const std::string &message) {
            record("violations", path, message);
        });
    int status = !result.at("violations").empty() || !result.at("errors").empty();
    if (isatty(STDOUT_FILENO)) {
        std::ostringstream out;
        for (auto key : {"fixed", "violations", "errors"})
            for (const auto &item : result.at(key))
                out << key << "  " << display(item.at("path")) << "  " << display(item.at("message")) << "\n";
        out << result.at("fixed").size() << " fixed | " << result.at("violations").size()
            << " violations | " << result.at("errors").size() << " errors\n";
        return respond(out.str(), status);
    }
    Json body = {{"result", result}, {"error", nullptr}};
    return respond(body.dump(2, ' ', false, Json::error_handler_t::replace) + "\n", status);
}

int main(int argc, char **argv) {
    @autoreleasepool {
        try {
            return cli_contract::run(argc, argv, command);
        } catch (const std::filesystem::filesystem_error &error) {
            return failure("unreadable-input", error.what(), 3);
        } catch (const std::exception &error) {
            return failure("internal-error", error.what(), 1);
        }
    }
}
