// @description Strata’s tsconfig.json must set compilerOptions.outDir to "dist".
static void requireOutDir(Strata &project) {
    project.requireCompilerOption(__FILE_NAME__, "outDir", "dist");
}
