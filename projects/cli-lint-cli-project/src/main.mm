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
// Escape untrusted project strings before writing them to a terminal.
static string display(const Json &value) {
    auto quoted = value.dump(-1, ' ', false, Json::error_handler_t::replace);
    return quoted.substr(1, quoted.size() - 2);
}
static int failure(string id, string message, int status) {
    if (isatty(STDOUT_FILENO))
        return respond(id + ": " + display(message) + "\n", status);
    return jsonResponse({{"result", nullptr}, {"error", {{"id", id}, {"message", message}}}}, status);
}
static string terminalReport(const Json &result) {
    ostringstream out;
    out << "Lint CLI Project  " << display(result.at("project")) << "\n";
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

static int command(Strings args) {
    const auto contract = parse(resources::contract).data;
    if (args == Strings{"--describe"})
        return jsonResponse(contract, 0);
    if (args == Strings{"--help"})
        return respond(helpText(contract), 0);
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
