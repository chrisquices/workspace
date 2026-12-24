// @description Only folders may appear directly inside Strata’s headless/.
static void checkHeadlessFiles(Strata &project) {
    project.restrictNames(__FILE_NAME__, "headless", false, {});
}
