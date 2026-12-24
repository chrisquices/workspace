// @description Each component folder under Strata’s ui/primitives/ must directly contain at least one .vue file.
static void requirePrimitiveVue(Strata &project) {
    project.requireFileInSubfolders(__FILE_NAME__, "ui/primitives", ".vue");
}
