// @description Strata’s tsconfig.json must set compilerOptions.declaration to true.
static void requireDeclaration(Strata &project) {
    project.requireCompilerOption(__FILE_NAME__, "declaration", true);
}
