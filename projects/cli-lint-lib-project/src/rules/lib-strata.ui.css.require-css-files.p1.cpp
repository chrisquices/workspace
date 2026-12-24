// @description Only .css files may appear inside Strata’s ui/css/.
static void checkCssFiles(Strata &project) {
    project.restrictExtensions(__FILE_NAME__, "ui/css", {".css"});
}
