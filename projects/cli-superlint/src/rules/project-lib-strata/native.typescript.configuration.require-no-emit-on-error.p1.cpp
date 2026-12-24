// @description Strata’s tsconfig.json must set compilerOptions.noEmitOnError to true.
static void requireNoEmitOnError(Strata &project) {
    project.requireCompilerOption(__FILE_NAME__, "noEmitOnError", true);
}
