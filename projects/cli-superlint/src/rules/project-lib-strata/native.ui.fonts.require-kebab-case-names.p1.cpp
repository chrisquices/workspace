// @description Strata font family folders inside ui/fonts/ must use lowercase kebab-case.
static void checkFontFamilyNames(Strata &project) {
    project.requireKebabNames(__FILE_NAME__, "ui/fonts");
}
