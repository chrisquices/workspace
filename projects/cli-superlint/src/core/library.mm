#include "project-lib-rules.hpp"
#include "strata.hpp"
#include "project-lib-strata-rules.hpp"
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


static void checkLibrary(const Path &path, Json &result, const Path &dir) {
    auto package = readConfig(path / "package.json");
    if (!package.is_null()) checkPackageName(path,result,package);
    if (path.filename() == "lib-strata") {
        result["groups"].push_back("project-lib-strata");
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
            issue(result,"errors","TypeScript","tsconfig.json","Cannot read a JSON object from tsconfig.json.");
        } else {
            result["skipped"]["Missing tsconfig.json"] = 5;
        }

        if (strata.directory("headless")) {
            auto output = run(dir/"node", @[native(dir/"eslint/lint-headless.js")], path, dir);
            if (output.status) throw runtime_error("ESLint failed: " + output.diagnostics);
            merge(result, Json::parse(output.text));
        }
    }
}
