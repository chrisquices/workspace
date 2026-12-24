// @description Only .vue and .ts files may appear inside Strata’s ui/blocks/.
static void checkBlocksFiles(Strata &project) {
    project.restrictExtensions(__FILE_NAME__, "ui/blocks", {".vue",".ts"});
}
