#import <Foundation/Foundation.h>
#include <mach-o/getsect.h>
#include <mach-o/ldsyms.h>
#include <filesystem>
#include <fstream>
#include <algorithm>
#include <regex>
#include <vector>
#include <sstream>
#include "contract.hpp"
#include <unistd.h>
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
    out << "Lint Lib Project  " << display(result.at("project")) << "\n";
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
#include "rules/lib.require-projects-parent.hpp"
#include "rules/lib.require-lib-prefix.hpp"
#include "rules/lib.package.identity.require-package-name-to-match-folder.p1.cpp"

#include "core/strata.hpp"
#include "core/eslint.mm"
#include "rules/lib-strata.structure.directories.require-headless-at-root.p1.cpp"
#include "rules/lib-strata.structure.directories.require-ui-at-root.p1.cpp"
#include "rules/lib-strata.structure.directories.require-primitives-inside-ui.p1.cpp"
#include "rules/lib-strata.structure.directories.require-blocks-inside-ui.p1.cpp"
#include "rules/lib-strata.structure.directories.require-css-inside-ui.p1.cpp"
#include "rules/lib-strata.structure.directories.require-fonts-inside-ui.p1.cpp"
#include "rules/lib-strata.headless.modules.require-index-ts.p1.cpp"
#include "rules/lib-strata.ui.primitives.require-index-ts.p1.cpp"
#include "rules/lib-strata.ui.blocks.require-index-ts.p1.cpp"
#include "rules/lib-strata.structure.directories.ban-unexpected-folders-at-project-root.p1.cpp"
#include "rules/lib-strata.structure.files.ban-unexpected-files-at-project-root.p1.cpp"
#include "rules/lib-strata.ui.directories.ban-unexpected-folders.p1.cpp"
#include "rules/lib-strata.ui.files.ban-unexpected-files.p1.cpp"
#include "rules/lib-strata.headless.directories.require-only-folders.p1.cpp"
#include "rules/lib-strata.headless.modules.require-typescript-files.p1.cpp"
#include "rules/lib-strata.headless.modules.ban-nested-folders.p1.cpp"
#include "rules/lib-strata.ui.blocks.require-vue-or-typescript-files.p1.cpp"
#include "rules/lib-strata.ui.primitives.require-vue-or-typescript-files.p1.cpp"
#include "rules/lib-strata.ui.css.require-css-files.p1.cpp"
#include "rules/lib-strata.ui.css.require-base-css.p1.cpp"
#include "rules/lib-strata.headless.modules.require-kebab-case-names.p1.cpp"
#include "rules/lib-strata.ui.primitives.require-kebab-case-names.p1.cpp"
#include "rules/lib-strata.ui.primitives.ban-nested-folders.p1.cpp"
#include "rules/lib-strata.ui.primitives.require-vue-component.p1.cpp"
#include "rules/lib-strata.ui.blocks.require-kebab-case-names.p1.cpp"
#include "rules/lib-strata.ui.blocks.ban-nested-folders.p1.cpp"
#include "rules/lib-strata.ui.blocks.require-vue-component.p1.cpp"
#include "rules/lib-strata.ui.components.require-pascal-case-filenames.p1.cpp"
#include "rules/lib-strata.ui.css.ban-nested-folders.p1.cpp"
#include "rules/lib-strata.ui.fonts.require-only-folders.p1.cpp"
#include "rules/lib-strata.package.scripts.require-build-command.p1.cpp"
#include "rules/lib-strata.package.scripts.require-watch-command.p1.cpp"
#include "rules/lib-strata.package.scripts.require-build-before-packaging.p1.cpp"
#include "rules/lib-strata.package.files.require-only-dist.p1.cpp"
#include "rules/lib-strata.package.exports.require-dist-paths.p1.cpp"
#include "rules/lib-strata.typescript.configuration.require-strict-mode.p1.cpp"
#include "rules/lib-strata.typescript.configuration.require-declarations.p1.cpp"
#include "rules/lib-strata.typescript.configuration.require-declaration-only-output.p1.cpp"
#include "rules/lib-strata.typescript.configuration.require-dist-output-directory.p1.cpp"
#include "rules/lib-strata.typescript.configuration.require-no-emit-on-error.p1.cpp"
#include "rules/lib-strata.ui.fonts.require-kebab-case-names.p1.cpp"
#include "rules/lib-strata.ui.fonts.ban-unexpected-file-types.p1.cpp"
#include "rules/lib-strata.ui.fonts.ban-nested-folders.p1.cpp"
#include "rules/lib-strata.ui.fonts.require-woff2-file.p1.cpp"
#include "rules/lib-strata.structure.files.require-tsconfig-json-at-root.p1.cpp"
#include "rules/lib-strata.structure.files.require-vite-config-ts-at-root.p1.cpp"
#include "rules/lib-strata.package.configuration.require-module-type.p1.cpp"

static Json readConfig(const Path &file) {
    auto status = fs::symlink_status(file);
    if (!fs::exists(status)) return nullptr;
    if (fs::is_regular_file(status)) {
        ifstream input(file);
        if (input) {
            auto document = Json::parse(input, nullptr, false, file.filename() == "tsconfig.json");
            if (document.is_object()) return document;
        }
    }
    return Json(Json::value_t::discarded);
}

static int command(const cli_contract::Input &input) {
    auto directory = input.project();
    if (directory.starts_with("~/") && getenv("HOME"))
        directory = string(getenv("HOME")) + directory.substr(1);
    error_code ec;
    auto path = fs::canonical(directory, ec);
    if (ec || !fs::is_directory(path))
        return failure("unreadable-input", "Cannot open project folder: " + directory, 3);
    Json result{{"project",path.string()},{"fixed",Json::array()},{"violations",Json::array()},
                {"errors",Json::array()},{"skipped",Json::object()},{"passed",0},{"total",2}};
    checkLocation(path,result);
    checkPrefix(path,result);
    auto package = readConfig(path / "package.json");
    if (path.filename().string().starts_with("lib-") && !package.is_null())
        checkPackageName(path,result,package);
    if (path.filename() == "lib-strata") {
        auto typescript = readConfig(path / "tsconfig.json");
        Strata strata{path,result,package,typescript};
        strata.check(requireHeadless);
        strata.check(requireUi);
        strata.check(requirePrimitives);
        strata.check(requireBlocks);
        strata.check(requireCss);
        strata.check(requireFonts);
        strata.check(requireHeadlessEntries);
        strata.check(requirePrimitivesEntries);
        strata.check(requireBlocksEntries);
        strata.check(checkRootFolders);
        strata.check(checkRootFiles);
        strata.check(checkUiFolders);
        strata.check(checkUiFiles);
        strata.check(checkHeadlessFiles);
        strata.check(checkModuleFiles);
        strata.check(checkModuleFolders);
        strata.check(checkBlocksFiles);
        strata.check(checkPrimitivesFiles);
        strata.check(checkCssFiles);
        strata.check(requireBaseCss);
        strata.check(checkHeadlessNames);
        strata.check(checkPrimitiveNames);
        strata.check(checkPrimitiveNesting);
        strata.check(requirePrimitiveVue);
        strata.check(checkBlockNames);
        strata.check(checkBlockNesting);
        strata.check(requireBlockVue);
        strata.check(checkVueNames);
        strata.check(checkCssNesting);
        strata.check(checkFontFolders);
        strata.check(checkFontFamilyNames);
        strata.check(checkFontTypes);
        strata.check(checkFontNesting);
        strata.check(requireWoff2);
        strata.check(requireTsConfig);
        strata.check(requireViteConfig);
        checkHeadlessCode(strata);
        if (package.is_object()) {
            strata.check(requireModuleType);
            strata.check(requireBuildCommand);
            strata.check(requireWatchCommand);
            strata.check(requirePrepackBuild);
            strata.check(requireOnlyDist);
            strata.check(requireDistExports);
        } else {
            result["skipped"]["Missing or invalid package.json"] = 6;
        }
        if (typescript.is_object()) {
            strata.check(requireStrict);
            strata.check(requireDeclaration);
            strata.check(requireEmitDeclarationOnly);
            strata.check(requireOutDir);
            strata.check(requireNoEmitOnError);
        } else if (typescript.is_discarded()) {
            return failure("unreadable-input","Cannot read a JSON object from tsconfig.json.",3);
        } else {
            result["skipped"]["Missing tsconfig.json"] = 5;
        }
    }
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
