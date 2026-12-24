// @description Strata’s prepack script must invoke the build script.
static void requirePrepackBuild(Strata &project) {
    static const regex build(R"(^\s*(npm run|pnpm( run)?|yarn( run)?|bun run)\s+build\s*($|&&))");
    if (!regex_search(project.script("prepack"), build))
        project.violation(__FILE_NAME__, "package.json", "Prepack must run the build.", "Set scripts.prepack to npm run build.");
}
