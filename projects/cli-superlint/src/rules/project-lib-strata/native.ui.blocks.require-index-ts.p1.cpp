// @description Every direct subfolder of ui/blocks/ in Strata must contain index.ts.
static void requireBlocksEntries(Strata &project) {
    project.requireEntries(__FILE_NAME__, "ui/blocks");
}
