// @description Only .woff2 and .txt files may appear inside Strata font family folders.
static void checkFontTypes(Strata &project) {
    for (const auto &family : project.subfolders("ui/fonts"))
        project.restrictExtensions(__FILE_NAME__, family, {".woff2",".txt"});
}
