// @description Each font family folder inside Strata’s ui/fonts/ must contain files only.
static void checkFontNesting(Strata &project) {
    for (const auto &family : project.subfolders("ui/fonts"))
        project.restrictNames(__FILE_NAME__, family, true, {});
}
