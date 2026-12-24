// @description Direct subfolders of Strata’s headless/ must use lowercase kebab-case.
static void checkHeadlessNames(Strata &project) {
    project.requireKebabNames(__FILE_NAME__, "headless");
}
