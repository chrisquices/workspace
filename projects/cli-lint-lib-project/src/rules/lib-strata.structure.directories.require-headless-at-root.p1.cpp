// @description Strata must contain the directory headless/.
static void requireHeadless(Strata &project) {
    project.requireDirectory(__FILE_NAME__, "headless");
}
