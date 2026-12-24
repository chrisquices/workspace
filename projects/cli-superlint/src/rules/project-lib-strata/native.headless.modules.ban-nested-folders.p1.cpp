// @description Strata’s headless modules must not contain subfolders.
static void checkModuleFolders(Strata &project) {
    if (!project.directory("headless")) return;
    for (const auto &module : fs::directory_iterator(project.root / "headless"))
        if (fs::is_directory(module.symlink_status()))
            project.restrictNames(__FILE_NAME__, Path("headless") / module.path().filename(), true, {});
}
