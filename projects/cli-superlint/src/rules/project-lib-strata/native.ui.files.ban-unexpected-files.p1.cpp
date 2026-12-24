// @description Allow only utils.ts as a file directly inside Strata’s ui/.
static void checkUiFiles(Strata &project) {
    project.restrictNames(__FILE_NAME__, "ui", false, {"utils.ts"});
}
