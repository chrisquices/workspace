// @description Strata’s tsconfig.json must set compilerOptions.strict to true.
static void requireStrict(Strata &project) {
    project.requireCompilerOption(__FILE_NAME__, "strict", true);
}
