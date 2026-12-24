// @description Strata must contain the directory ui/fonts/.
static void requireFonts(Strata &project) {
    project.requireDirectory(__FILE_NAME__, "ui/fonts");
}
