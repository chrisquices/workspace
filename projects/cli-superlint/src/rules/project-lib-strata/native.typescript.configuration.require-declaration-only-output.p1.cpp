// @description Strata’s tsconfig.json must set compilerOptions.emitDeclarationOnly to true.
static void requireEmitDeclarationOnly(Strata &project) {
    project.requireCompilerOption(__FILE_NAME__, "emitDeclarationOnly", true);
}
