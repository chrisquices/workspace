// @description Direct subfolders of Strata’s ui/primitives/ must use lowercase kebab-case.
static void checkPrimitiveNames(Strata &project) {
    project.requireKebabNames(__FILE_NAME__, "ui/primitives");
}
