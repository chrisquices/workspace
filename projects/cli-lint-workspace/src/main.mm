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

static std::string helpText(const Json &contract) {
    const auto &meta = contract.at("metadata");
    const auto &commands = contract.at("commands");
    std::ostringstream out;
    out << meta.at("title").get<std::string>() << "\n" << meta.at("description").get<std::string>()
        << "\n\nUsage\n  " << commands.at("run").at("command").get<std::string>();
    for (const auto &option : contract.at("options"))
        out << " --" << option.at("name").get<std::string>() << " <" << option.at("type").get<std::string>() << ">";
    out << "\n\nOptions\n";
    for (auto flag : {"help", "describe"})
        out << "  --" << flag << "  " << commands.at(flag).at("description").get<std::string>() << "\n";
    for (const auto &option : contract.at("options"))
        out << "  --" << option.at("name").get<std::string>() << " <" << option.at("type").get<std::string>()
            << ">  " << option.at("description").get<std::string>() << "\n";
    out << "\nExamples\n";
    for (const auto &sample : contract.at("examples")) {
        out << "  " << commands.at(sample.at("command").get<std::string>()).at("command").get<std::string>();
        for (const auto &[name, value] : sample.at("arguments").items()) {
            out << " --" << name << " '";
            for (char ch : value.is_string() ? value.get<std::string>() : value.dump())
                out << (ch == '\'' ? "'\\''" : std::string(1, ch));
            out << "'";
        }
        out << "\n";
    }
    return out.str();
}

static int command(int argc, char **argv) {
    using namespace workspace;
    if (argc == 2 && std::string_view(argv[1]) == "--describe")
        return respond(std::string(contractJson) + "\n", 0);
    if (argc == 2 && std::string_view(argv[1]) == "--help")
        return respond(helpText(Json::parse(contractJson)), 0);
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
            return command(argc, argv);
        } catch (const std::filesystem::filesystem_error &error) {
            return failure("unreadable-input", error.what(), 3);
        } catch (const std::exception &error) {
            return failure("internal-error", error.what(), 1);
        }
    }
}
