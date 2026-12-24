// @description Strata’s package.json must define a nonempty scripts.build command.
static void requireBuildCommand(Strata &project) {
    if (project.script("build").find_first_not_of(" \t\r\n") == string::npos)
        project.violation(__FILE_NAME__, "package.json", "Missing build command.", "Define scripts.build.");
}
