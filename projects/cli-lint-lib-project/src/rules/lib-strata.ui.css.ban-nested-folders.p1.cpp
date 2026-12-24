// @description Strata’s ui/css/ must contain files only.
static void checkCssNesting(Strata &project) {
    project.restrictNames(__FILE_NAME__, "ui/css", true, {});
}
