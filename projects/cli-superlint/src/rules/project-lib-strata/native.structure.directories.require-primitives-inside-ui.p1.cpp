// @description Strata must contain the directory ui/primitives/.
static void requirePrimitives(Strata &project) {
    project.requireDirectory(__FILE_NAME__, "ui/primitives");
}
