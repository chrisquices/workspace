// @description Every direct subfolder of headless/ in Strata must contain index.ts.
static void requireHeadlessEntries(Strata &project) {
    project.requireEntries(__FILE_NAME__, "headless");
}
