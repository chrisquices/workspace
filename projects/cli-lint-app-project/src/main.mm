#import <Foundation/Foundation.h>
#include <mach-o/getsect.h>
#include <mach-o/ldsyms.h>
#include <filesystem>
#include <sstream>
#include <fstream>
#include "contract.hpp"
#include <unistd.h>
#include <sys/ioctl.h>
#include <cstdio>

namespace cli {
using namespace std;
namespace fs = std::filesystem;
using Json = nlohmann::json;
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
    out << "Lint App Project  " << display(result.at("project")) << "\n";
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
struct Scratch {
    Path path;
    Scratch() {
        auto pattern = (Path(NSTemporaryDirectory().fileSystemRepresentation) / "lint-app.XXXXXX").string();
        if (!mkdtemp(pattern.data())) throw runtime_error("Cannot create temporary tools directory.");
        path = pattern;
    }
    ~Scratch() { error_code ec; fs::remove_all(path, ec); }
};

static NSString *native(const Path &path) {
    return [NSString stringWithUTF8String:path.c_str()];
}

struct Output { int status; string text, diagnostics; };

static Output run(const Path &executable, NSArray<NSString *> *args, const Path &cwd, const Path &scratch) {
    NSTask *task = [NSTask new];
    task.executableURL = [NSURL fileURLWithPath:native(executable)];
    task.arguments = args;
    task.currentDirectoryURL = [NSURL fileURLWithPath:native(cwd)];
    task.environment = @{@"PATH":native(scratch), @"HOME":native(scratch),
                         @"TMPDIR":native(scratch), @"LC_ALL":@"C", @"PHP_INI_SCAN_DIR":@""};
    task.standardInput = NSFileHandle.fileHandleWithNullDevice;
    NSPipe *pipe = [NSPipe pipe];
    task.standardOutput = pipe;
    NSString *log = native(scratch / "stderr");
    if (![NSFileManager.defaultManager createFileAtPath:log contents:nil attributes:nil])
        throw runtime_error("Cannot open diagnostics file.");
    task.standardError = [NSFileHandle fileHandleForWritingAtPath:log];
    NSError *error = nil;
    if (![task launchAndReturnError:&error]) throw runtime_error(error.localizedDescription.UTF8String);
    NSData *out = [pipe.fileHandleForReading readDataToEndOfFile];
    [task waitUntilExit];
    NSData *err = [NSData dataWithContentsOfFile:log];
    return {task.terminationStatus, string((const char *)out.bytes ?: "", out.length),
            string((const char *)err.bytes ?: "", err.length)};
}

static void unpack(const Path &dir) {
    unsigned long length = 0;
    auto bytes = getsectiondata(&_mh_execute_header, "__DATA_CONST", "__tools", &length);
    auto archive = native(dir / "tools.tgz");
    if (!bytes || !length || ![[NSData dataWithBytesNoCopy:bytes length:length freeWhenDone:NO]
                                  writeToFile:archive atomically:NO])
        throw runtime_error("Cannot read embedded tools.");
    auto result = run("/usr/bin/tar", @[@"-xzf", archive], dir, dir);
    if (result.status) throw runtime_error("Cannot extract embedded tools. " + result.diagnostics);
}

static void blocked(Json &errors, string tool, string file, string message, string suggestion) {
    errors.push_back({{"path",file},{"line",nullptr},{"message",message},{"rule",tool},
                      {"fixed",false},{"suggestion",suggestion}});
}

static string laravelEligibility(const Path &path, Json &errors) {
    if (!fs::is_regular_file(path/"composer.json")) return "No composer.json";
    ifstream file(path/"composer.json");
    auto manifest = Json::parse(file,nullptr,false);
    if (!manifest.is_object() ||
        (manifest.contains("require") && !manifest["require"].is_object()) ||
        (manifest.contains("require") && manifest["require"].contains("laravel/framework") &&
         !manifest["require"]["laravel/framework"].is_string())) {
        blocked(errors, "Composer", "composer.json", "Cannot determine Laravel eligibility.",
                "Check that composer.json is readable, valid JSON and declares dependencies as version strings.");
        return "Invalid composer.json";
    }
    if (!manifest.contains("require") || !manifest["require"].contains("laravel/framework"))
        return "No Laravel framework dependency";
    if (!fs::is_regular_file(path/"bootstrap/app.php")) return "Missing Laravel bootstrap/app.php";
    return {};
}

static Json checkProject(const Path &path) {
    Json errors = Json::array();
    const auto laravel = laravelEligibility(path, errors);
    const bool hasApp = fs::is_directory(path/"app");
    string stan = laravel;
    if (stan.empty()) {
        if (!hasApp)
            blocked(errors, "Deptrac", "app", "Missing Laravel app directory.", "Restore the app/ directory.");
        for (auto required : {"vendor/autoload.php", "vendor/laravel/framework/src/Illuminate/Foundation/Application.php",
                              "vendor/nesbot/carbon/extension.neon"}) {
            if (!fs::is_regular_file(path/required)) {
                stan = string("Missing ") + required;
                blocked(errors, "PHPStan", required, "Laravel dependencies are incomplete.", "Run the install command with Composer in the project folder.");
                break;
            }
        }
    }
    Scratch scratch;
    const auto &dir = scratch.path;
    struct Check { const char *name; string skip; NSArray<NSString *> *args; };
    Check checks[] = {
        {"ESLint", "", @[native(dir/"eslint/lint-scripts.js")]},
        {"Rector", laravel, @[@"-n",@"-d",@"memory_limit=1G",native(dir/"phpstan/vendor/bin/rector"),@"process",
                            @"--config",native(dir/"config/rector.php"),@"--output-format=json",
                            @"--no-progress-bar",@"--no-diffs",@"--no-ansi"]},
        {"Pint", laravel, @[@"-n",native(dir/"pint"),@"--config",native(dir/"config/pint.json"),@"--no-cache",@"--format=json"]},
        {"PHP-CS-Fixer", laravel, @[@"-n",native(dir/"php-cs-fixer.phar"),@"fix",@"--config",native(dir/"config/php-cs-fixer.php"),
                          @"--sequential",@"--format=json"]},
        {"Deptrac", laravel.empty() && !hasApp ? "Missing app directory" : laravel, @[@"-n",native(dir/"deptrac/deptrac"),@"analyse",@"--config-file",native(dir/"config/deptrac.php"),
                     @"--no-cache",@"--no-progress",@"--formatter=json"]},
        {"PHPStan", stan, @[@"-n",@"-d",@"memory_limit=1G",native(dir/"phpstan/vendor/bin/phpstan"),@"analyse",
                            @"--configuration",native(dir/"phpstan/config/laravel.neon"),@"--no-progress",@"--error-format=json"]}
    };
    Json report{{"project",path.string()},{"fixed",Json::array()},{"violations",Json::array()},
                {"errors",errors},{"warnings",Json::array()},{"skipped",Json::object()},{"passed",0},{"total",size(checks)}};
    int total = 0;
    for (const auto &check : checks) {
        if (check.skip.empty()) ++total;
        else if (!laravel.empty()) report["skipped"][string(check.name)+": "+check.skip] = 1;
    }
    if (!total) return report;
    bool interactive = isatty(STDOUT_FILENO) && isatty(STDERR_FILENO);
    if (interactive) fprintf(stderr,"Preparing bundled tools...\r");
    unpack(dir);
    int index = 0;
    for (const auto &check : checks) {
        if (!check.skip.empty()) continue;
        ++index;
        if (interactive) fprintf(stderr,"\r\033[KChecking %d/%d  %s",index,total,check.name);
        auto record = [&](string category, Path name, Json line, string message, string rule = "", string suggestion = "") {
            if (name.is_absolute()) name = name.lexically_relative(path);
            report[category].push_back({{"path",name.string()},{"line",line},{"message",message},
                {"rule",rule.empty() ? check.name : rule},{"fixed",category=="fixed"},
                {"suggestion",suggestion}});
        };
        try {
            string tool = check.name;
            auto output = run(dir/(tool == "ESLint" ? "node" : "php"), check.args, path, dir);
            // Rector exits successfully with plain text even in JSON mode when no rules are registered.
            if (tool == "Rector" && !output.status && output.diagnostics.empty() &&
                output.text.find("[WARNING] Register rules or sets in your \"rector.php\" config") != string::npos) {
                record("warnings",".",nullptr,"Rector ran with no rules configured.");
                report["passed"] = report["passed"].get<int>() + 1;
                continue;
            }
            auto data = Json::parse(output.text,nullptr,false);
            if (!data.is_object()) throw runtime_error(output.diagnostics + output.text);
            if (tool == "ESLint") {
                if (output.status) throw runtime_error(output.diagnostics);
                if (data.at("count") == 0) {
                    report["skipped"]["ESLint: No JavaScript, TypeScript, Vue, HTML or Blade files"] = 1;
                    continue;
                }
                for (const auto &file : data.at("fixed"))
                    record("fixed",file.get<string>(),nullptr,"Applied ESLint fixes");
                for (const auto &entry : data.at("findings"))
                    record(entry.at("fatal").get<bool>() ? "errors" : "violations",
                           entry.at("path").get<string>(),entry.at("line"),entry.at("message"),entry.at("rule"));
                if (!data.at("findings").empty()) continue;
            } else if (tool == "Rector") {
                const auto &totals = data.at("totals");
                if (totals.at("changed_files") != 0)
                    for (const auto &file : data.at("changed_files"))
                        record("fixed",file.get<string>(),nullptr,"Refactored by Rector");
                if (totals.at("errors") != 0) {
                    for (const auto &error : data.at("errors"))
                        record("errors",error.value("file","."),error.value("line",Json(nullptr)),
                               error.at("message"),error.value("caused_by","Rector"));
                    continue;
                }
                if (output.status) throw runtime_error(output.diagnostics + output.text);
            } else if (tool == "PHPStan") {
                const auto &totals = data.at("totals");
                for (auto &[name,file] : data.at("files").items())
                    for (const auto &entry : file.at("messages"))
                        record(entry.value("identifier","")=="phpstan.internal" ? "errors" : "violations",
                               name,entry.at("line"),entry.at("message"),"PHPStan."+entry.value("identifier","analysis"),
                               entry.value("tip",""));
                for (const auto &error : data.at("errors"))
                    record("errors",".",nullptr,error.get<string>());
                if (totals.at("errors")!=0 || totals.at("file_errors")!=0) continue;
                if (output.status) throw runtime_error(output.diagnostics + output.text);
            } else if (tool == "Deptrac") {
                const auto &summary = data.at("Report");
                for (auto &[name,file] : data.at("files").items())
                    for (const auto &entry : file.at("messages"))
                        record("violations",name,entry.at("line"),entry.at("message"),"Deptrac","Remove the forbidden dependency.");
                if (summary.at("Errors") != 0 || (output.status && summary.at("Violations") == 0))
                    throw runtime_error(output.diagnostics + output.text);
                if (summary.at("Violations") != 0) continue;
            } else {
                for (const auto &file : data.at("files"))
                    record("fixed",file.at("name").get<string>(),nullptr,"Formatted by "+tool);
                if (output.status)
                    throw runtime_error(output.diagnostics + output.text);
            }
            report["passed"] = report["passed"].get<int>() + 1;
        } catch (const exception &e) {
            record("errors",".",nullptr,string(check.name)+" failed. "+e.what());
        }
    }
    if (interactive) fprintf(stderr,"\r\033[K");
    return report;
}

static int command(const cli_contract::Input &input) {
    auto directory = input.project();
    if (directory.starts_with("~/") && getenv("HOME"))
        directory = string(getenv("HOME")) + directory.substr(1);
    error_code ec;
    auto path = fs::canonical(directory, ec);
    if (ec || !fs::is_directory(path))
        return failure("unreadable-input", "Cannot open project folder: " + directory, 3);
    auto name = path.filename().string();
    const bool eligible = name.starts_with("app-") || name.starts_with("lib-");
    if (!eligible || name.size() <= 4 || path.parent_path().filename() != "projects" ||
        path.parent_path().parent_path().filename()!="workspace")
        return failure("invalid-project","Expected app-<name> or lib-<name> directly inside workspace/projects.",2);
    auto result = checkProject(path);
    int status = !result["errors"].empty() || !result["violations"].empty();
    if (isatty(STDOUT_FILENO)) return respond(terminalReport(result),status);
    return jsonResponse({{"result",result},{"error",nullptr}},status);
}
}
int main(int argc, char **argv) {
    @autoreleasepool {
        try {
            return cli_contract::run(argc, argv, cli::command);
        } catch (const std::exception &e) {
            return cli::failure("internal-error",e.what(),1);
        }
    }
}
