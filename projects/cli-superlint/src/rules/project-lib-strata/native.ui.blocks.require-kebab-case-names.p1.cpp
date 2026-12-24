// @description Direct subfolders of Strata’s ui/blocks/ must use lowercase kebab-case.
static void checkBlockNames(Strata &project) {
    project.requireKebabNames(__FILE_NAME__, "ui/blocks");
}
