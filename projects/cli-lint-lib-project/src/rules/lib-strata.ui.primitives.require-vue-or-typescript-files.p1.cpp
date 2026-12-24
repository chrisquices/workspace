// @description Only .vue and .ts files may appear inside Strata’s ui/primitives/.
static void checkPrimitivesFiles(Strata &project) {
    project.restrictExtensions(__FILE_NAME__, "ui/primitives", {".vue",".ts"});
}
