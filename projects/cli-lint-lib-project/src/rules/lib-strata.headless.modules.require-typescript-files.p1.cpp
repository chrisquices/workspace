// @description Only .ts files may appear inside Strata’s headless modules.
static void checkModuleFiles(Strata &project) {
    if (!project.directory("headless")) return;
    for (const auto &module : fs::directory_iterator(project.root / "headless"))
        if (fs::is_directory(module.symlink_status()))
            project.restrictExtensions(__FILE_NAME__, Path("headless") / module.path().filename(), {".ts"});
}
