// @description Strata’s package.json files list must contain only dist.
static void requireOnlyDist(Strata &project) {
    if (!project.package.contains("files") || project.package.at("files") != Json::array({"dist"}))
        project.violation(__FILE_NAME__, "package.json", "Invalid package files list.", "List only dist in files.");
}
