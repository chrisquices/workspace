// @description Strata must contain the directory ui/css/.
static void requireCss(Strata &project) {
    project.requireDirectory(__FILE_NAME__, "ui/css");
}
