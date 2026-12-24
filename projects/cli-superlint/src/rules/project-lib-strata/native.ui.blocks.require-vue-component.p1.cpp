// @description Each component folder under Strata’s ui/blocks/ must directly contain at least one .vue file.
static void requireBlockVue(Strata &project) {
    project.requireFileInSubfolders(__FILE_NAME__, "ui/blocks", ".vue");
}
