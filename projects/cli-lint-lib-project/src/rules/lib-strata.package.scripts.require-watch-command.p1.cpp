// @description Strata’s package.json must define a nonempty scripts.watch command.
static void requireWatchCommand(Strata &project) {
    if (project.script("watch").find_first_not_of(" \t\r\n") == string::npos)
        project.violation(__FILE_NAME__, "package.json", "Missing watch command.", "Define scripts.watch.");
}
