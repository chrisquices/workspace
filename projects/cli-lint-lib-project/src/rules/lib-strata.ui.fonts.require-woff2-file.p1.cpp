// @description Every Strata font family folder inside ui/fonts/ must directly contain a .woff2 file.
static void requireWoff2(Strata &project) {
    project.requireFileInSubfolders(__FILE_NAME__, "ui/fonts", ".woff2");
}
