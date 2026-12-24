#import <Foundation/Foundation.h>
#include "project.hpp"
#include "contract.hpp"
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
static int command(const cli_contract::Input &input) {
    auto directory = input.project();
    if (directory.starts_with("~/") && getenv("HOME"))
        directory = string(getenv("HOME")) + directory.substr(1);
    error_code ec;
    auto path = fs::canonical(directory, ec);
    if (ec || !fs::is_directory(path))
        return failure("unreadable-input", "Cannot open project folder: " + directory, 3);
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
            return cli_contract::run(argc, argv, cli::command);
        } catch (const cli::Cancelled &) {
            return cli::failure("cancelled", "Check interrupted.", 128 + cli::interrupted);
        } catch (const std::filesystem::filesystem_error &e) {
            return cli::failure("unreadable-input", e.what(), 3);
        } catch (const std::exception &e) {
            return cli::failure("internal-error", e.what(), 1);
        }
    }
}
