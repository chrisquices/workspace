#import <Foundation/Foundation.h>
#include "project.hpp"
#include "resources.hpp"

namespace cli {
static int respond(const string &text, int code) {
    auto output = [[NSFileHandle alloc] initWithFileDescriptor:STDOUT_FILENO closeOnDealloc:NO];
    [output writeData:[NSData dataWithBytes:text.data() length:text.size()]];
    return code;
}
static int jsonResponse(const Json &body, int status) {
    return respond(body.dump(2, ' ', false, Json::error_handler_t::replace) + "\n", status);
}
static int failure(string id, string message, int status) {
    return jsonResponse({{"result", nullptr}, {"error", {{"id", id}, {"message", message}}}}, status);
}
static int command(Strings args) {
    const auto contract = parse(resources::contract).data;
    if (args == Strings{"--describe"})
        return jsonResponse(contract, 0);
    if (args == Strings{"--help"}) {
        auto &meta = contract.at("metadata");
        string help =
            meta.at("title").get<string>() + "\n" + meta.at("description").get<string>() +
            "\n\nUsage\n  enforce-cli-project --project <folder>\n\nOptions\n"
            "  --help  Show the available options.\n  --describe  Export the machine-readable contract.\n"
            "  --project <folder>  " +
            contract["options"][0]["description"].get<string>() +
            "\n\nExamples\n  enforce-cli-project --project \"/path/to/workspace/projects/cli-example\"\n";
        return respond(help, 0);
    }
    for (auto &arg : args)
        if (arg.starts_with("-") && arg != "--help" && arg != "--describe" && arg != "--project")
            return failure("unknown-option", "Unknown option '" + arg + "'. Run --help for usage.", 2);
    if (args.size() != 2 || args[0] != "--project" || args[1].empty() || args[1].starts_with("-"))
        return failure("invalid-options", "Expected --project followed by a project folder.", 2);
    if (args[1].starts_with("~/") && getenv("HOME"))
        args[1] = string(getenv("HOME")) + args[1].substr(1);
    error_code ec;
    auto path = fs::canonical(args[1], ec);
    if (ec || !fs::is_directory(path))
        return failure("unreadable-input", "Cannot open project folder: " + args[1], 3);
    auto result = Project(path).run();
    int status = !result["errors"].empty() || !result["violations"].empty();
    return jsonResponse({{"result", result}, {"error", nullptr}}, status);
}
}
int main(int argc, char **argv) {
    @autoreleasepool {
        try {
            return cli::command({argv + 1, argv + argc});
        } catch (const std::exception &e) {
            return cli::failure("internal-error", e.what(), 1);
        }
    }
}
