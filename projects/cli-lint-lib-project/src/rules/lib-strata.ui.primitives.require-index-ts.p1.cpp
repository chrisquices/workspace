// @description Every direct subfolder of ui/primitives/ in Strata must contain index.ts.
static void requirePrimitivesEntries(Strata &project) {
    project.requireEntries(__FILE_NAME__, "ui/primitives");
}
