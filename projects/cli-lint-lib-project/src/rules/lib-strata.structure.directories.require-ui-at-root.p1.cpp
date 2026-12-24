// @description Strata must contain the directory ui/.
static void requireUi(Strata &project) {
    project.requireDirectory(__FILE_NAME__, "ui");
}
