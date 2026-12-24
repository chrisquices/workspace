// @description Strata must contain the stylesheet ui/css/base.css.
static void requireBaseCss(Strata &project) {
    if (!project.directory("ui/css") || !fs::is_regular_file(fs::symlink_status(project.root / "ui/css/base.css")))
        project.violation(__FILE_NAME__, "ui/css/base.css", "Missing base stylesheet.", "Add ui/css/base.css.");
}
