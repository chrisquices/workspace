#import <Foundation/Foundation.h>
#include <mach-o/getsect.h>
#include <mach-o/ldsyms.h>
#include <filesystem>
#include <sstream>
#include <fstream>
#include "contract.hpp"
#include "core/mcp.hpp"
#include <unistd.h>
#include <sys/ioctl.h>
#include <cstdio>

#include <fcntl.h>
#include <regex>
#include "project.hpp"
#include "targets.hpp"
#include "identifiers.hpp"

namespace cli {
using namespace std;
namespace fs = std::filesystem;

using Path = fs::path;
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
    out << "Superlint  " << display(result.at("path")) << "\n";
    for (auto key : {"errors", "warnings", "violations", "fixed"}) {
        const auto &entries = result.at(key);
        if (entries.empty())
            continue;
        out << "\n" << key << " (" << entries.size() << ")\n";
        for (auto &item : entries) {
            out << "  " << display(item.at("path"));
            if (!item.at("line").is_null())
                out << ":" << item.at("line");
            out << "  " << display(item.at("message")) << "\n";
            if (item.at("suggestion") != "")
                out << "    " << display(item.at("suggestion")) << "\n";
            if (!item.at("rule").is_null())
                out << "    " << display(item.at("rule")) << "\n";
        }
    }
    for (auto &[reason, count] : result.at("skipped").items())
        out << "\n  Skipped " << count << "  " << reason << "\n";
    out << "\n"
        << result.at("passed") << "/" << result.at("total") << " checks passed"
        << "  |  " << result.at("fixed").size() << " fixed"
        << "  |  " << result.at("violations").size() << " violations"
        << "  |  " << result.at("errors").size() << " errors\n";
    return out.str();
}

static void issue(Json &report, string category, string rule, string path, string message) {
    report[category].push_back({{"path",path},{"message",message},{"rule",rule},
        {"fixed",category=="fixed"},{"line",nullptr},{"suggestion",""}});
}

static void merge(Json &result, const Json &part) {
    for (auto key : {"fixed","violations","errors","warnings"})
        if (part.contains(key))
            for (const auto &item : part.at(key)) result[key].push_back(item);
    if (part.contains("skipped")) result["skipped"].update(part.at("skipped"));
    for (auto key : {"passed","total"})
        result[key] = result[key].get<int>() + part.at(key).get<int>();
}

void checkDirectory(const Path &, Json &, bool);
#include "tools.mm"
#include "library.mm"
#include "project-cli-superlint-rules.hpp"

static int command(const cli_contract::Input &input) {
    if (input.mcp()) {
        using cli_contract::mcp::Access;
        return cli_contract::mcp::serve(input.values, {
            {"", "", Access::edit},
        });
    }
    auto directory = input.path();
    if (directory.starts_with("~/") && getenv("HOME"))
        directory = string(getenv("HOME")) + directory.substr(1);
    error_code ec;
    auto path = fs::canonical(directory,ec);
    if (ec || !fs::is_directory(path))
        return failure("unreadable-input","Cannot open target: " + directory,3);
    const auto name = path.filename().string();
    const auto parent = path.parent_path();
    const auto collection = parent.filename().string();
    const bool workspaceRoot = name == "workspace" && collection != "projects" && collection != "skills";
    if (!workspaceRoot && (parent.parent_path().filename() != "workspace" || (collection != "projects" && collection != "skills")))
        return failure("invalid-target","Select the workspace root or one folder directly inside workspace/projects or workspace/skills.",2);
    auto type = name.substr(0,name.find('-'));
    bool skill = collection == "skills";
    if (!workspaceRoot && !skill && ((type != "app" && type != "cli" && type != "lib" && type != "site") || name.size() <= type.size()+1))
        return failure("unsupported-prefix","Unsupported project " + name + ". Expected app-, cli-, lib- or site- followed by a name.",2);
    auto key = collection + "/" + name;
    if (!workspaceRoot && !targets.contains(key))
        return failure("unregistered-target",key + " was not registered at build time. Rebuild Superlint.",2);

    Json result{{"path",path.string()},{"groups",Json::array()},{"fixed",Json::array()},
                {"violations",Json::array()},{"errors",Json::array()},{"warnings",Json::array()},
                {"skipped",Json::object()},{"passed",0},{"total",0}};
    if (workspaceRoot || skill) {
        result["groups"].push_back(workspaceRoot ? "workspace" : "skill");
        checkDirectory(path,result,workspaceRoot);
    } else {
        bool interactive = isatty(STDOUT_FILENO) && isatty(STDERR_FILENO);
        auto checkNative = [&](const string &group) {
            merge(result, Project(path).run(group, [&](size_t index, size_t total, const string &rule) {
                if (interactive) fprintf(stderr,"\r\033[KChecking %zu/%zu  %s",index+1,total,rule.c_str());
            }));
            if (interactive) fprintf(stderr,"\r\033[K");
        };
        result["groups"].push_back("project");
        checkNative("project");
        if (interactive) fprintf(stderr,"Preparing bundled tools...\r");
        checkCancellation();
        Scratch scratch;
        unpack(scratch.path);
        checkTools(path,scratch.path,"project",result);
        result["groups"].push_back("project-"+type);
        if (type=="cli" || type=="site") {
            checkNative("project-"+type);
            if (name=="cli-superlint") {
                result["groups"].push_back("project-cli-superlint");
                checkRuleNames(path,result);
            } else if (name=="site-christopherqc") {
                const string group = "project-" + name;
                result["groups"].push_back(group);
                checkNative(group);
                checkTools(path,scratch.path,group,result);
            }
        } else if (type=="lib") {
            checkLibrary(path,result,scratch.path);
        } else if (type=="app") {
            checkTools(path,scratch.path,"project-app",result);
            if (name=="app-paragon") {
                result["groups"].push_back("project-app-paragon");
                checkTools(path,scratch.path,"project-app-paragon",result);
            }
        }
    }
    int status = !result["errors"].empty() || !result["violations"].empty();
    if (isatty(STDOUT_FILENO)) return respond(terminalReport(result),status);
    return jsonResponse({{"result",result},{"error",nullptr}},status);
}
}
int main(int argc, char **argv) {
    signal(SIGINT, [](int signal) { cli::interrupted = signal; });
    signal(SIGTERM, [](int signal) { cli::interrupted = signal; });
    @autoreleasepool {
        try {
            return cli_contract::run(argc, argv, cli::command);
        } catch (const cli::Cancelled &) {
            return cli::failure("cancelled","Check interrupted.",128 + cli::interrupted);
        } catch (const std::filesystem::filesystem_error &e) {
            return cli::failure("unreadable-input",e.what(),3);
        } catch (const std::exception &e) {
            return cli::failure("internal-error",e.what(),1);
        }
    }
}
