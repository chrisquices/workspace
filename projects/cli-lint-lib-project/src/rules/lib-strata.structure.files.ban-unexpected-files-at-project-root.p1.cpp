// @description Allow only .gitignore, package.json, tsconfig.json, vite.config.ts, README.md and contract.yaml at the Strata root.
static void checkRootFiles(Strata &project) {
    project.restrictNames(__FILE_NAME__, "", false, {".gitignore","package.json","tsconfig.json","vite.config.ts","README.md","contract.yaml"});
}
