// @description Each component folder under Strata’s ui/blocks/ may contain files only.
static void checkBlockNesting(Strata &project) {
    for (const auto &folder : project.subfolders("ui/blocks"))
        project.restrictNames(__FILE_NAME__, folder, true, {});
}
