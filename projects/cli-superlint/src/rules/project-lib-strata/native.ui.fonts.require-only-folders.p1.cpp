// @description Only font family folders may appear directly inside Strata’s ui/fonts/.
static void checkFontFolders(Strata &project) {
    project.restrictNames(__FILE_NAME__, "ui/fonts", false, {});
}
