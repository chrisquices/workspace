#import <Foundation/Foundation.h>
#include "project.hpp"
#include "resources.hpp"
#include <unistd.h>
#include <sys/ioctl.h>
#include <cstdio>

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
// Escape untrusted project strings before writing them to a terminal.
static string display(const Json &value) {
    auto quoted = value.dump(-1, ' ', false, Json::error_handler_t::replace);
    return quoted.substr(1, quoted.size() - 2);
}
static string terminalReport(const Json &result) {
    ostringstream out;
    out << "Enforce CLI Project  " << display(result.at("project")) << "\n";
    for (auto key : {"errors", "violations", "fixed"}) {
        const auto &entries = result.at(key);
        if (entries.empty())
            continue;
        out << "\n" << key << " (" << entries.size() << ")\n";
        for (auto &item : entries) {
            out << "  " << display(item.at("path"));
            if (!item.at("line").is_null())
                out << ":" << item.at("line");
            out << "  " << display(item.at("message")) << "\n";
            if (!item.at("fixed").get<bool>())
                out << "    " << display(item.at("suggestion")) << "\n";
            if (!item.at("rule").is_null())
                out << "    " << display(item.at("rule")) << "\n";
        }
    }
    for (auto &[reason, count] : result.at("skipped").items())
        out << "\n  Skipped " << count << "  " << reason << "\n";
    out << "\n"
        << result.at("passed") << "/" << result.at("total") << " rules passed"
        << "  |  " << result.at("fixed").size() << " fixed"
        << "  |  " << result.at("violations").size() << " violations"
        << "  |  " << result.at("errors").size() << " errors\n";
    return out.str();
}
static Json checkProject(const Path &path) {
    const bool interactive = isatty(STDOUT_FILENO) && isatty(STDERR_FILENO);
    struct ClearProgress {
        bool active;
        ~ClearProgress() {
            if (active) {
                fputs("\r\033[K", stderr);
                fflush(stderr);
            }
        }
    } clear{interactive};

    auto progress = [&](size_t completed, const string &rule) {
        if (!interactive)
            return;
        winsize size{};
        ioctl(STDERR_FILENO, TIOCGWINSZ, &size);
        const size_t width = size.ws_col ? size.ws_col - 1 : 79;
        const size_t total = rules().size();
        string line = "Checking ";
        if (width >= 48) {
            const size_t filled = completed * 18 / total;
            line += "[" + string(filled, '=') + string(18 - filled, ' ') + "] ";
        }
        line += to_string(completed) + "/" + to_string(total) + "  ";
        string label = rule.substr(rule.rfind('.') + 1);
        replace(label.begin(), label.end(), '-', ' ');
        line += label;
        if (line.size() > width)
            line.resize(width);
        fprintf(stderr, "\r\033[K%s", line.c_str());
        fflush(stderr);
    };
    progress(0, "Scanning project and applying fixes");
    return Project(path).run(progress);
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
    auto result = checkProject(path);
    int status = !result["errors"].empty() || !result["violations"].empty();
    if (isatty(STDOUT_FILENO))
        return respond(terminalReport(result), status);
    return jsonResponse({{"result", result}, {"error", nullptr}}, status);
}
}
int main(int argc, char **argv) {
    signal(SIGINT, [](int signal) { cli::interrupted = signal; });
    signal(SIGTERM, [](int signal) { cli::interrupted = signal; });
    @autoreleasepool {
        try {
            return cli::command({argv + 1, argv + argc});
        } catch (const cli::Cancelled &) {
            return cli::failure("cancelled", "Check interrupted.", 128 + cli::interrupted);
        } catch (const std::filesystem::filesystem_error &e) {
            return cli::failure("unreadable-input", e.what(), 3);
        } catch (const std::exception &e) {
            return cli::failure("internal-error", e.what(), 1);
        }
    }
}
