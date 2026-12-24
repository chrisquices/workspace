// @description When Strata has a package.json, its type must be module.
static void requireModuleType(Strata &project) {
    if (!project.package.contains("type") || project.package.at("type") != "module")
        project.violation(__FILE_NAME__, "package.json", "Expected an ES module package.", "Set type to module.");
}
