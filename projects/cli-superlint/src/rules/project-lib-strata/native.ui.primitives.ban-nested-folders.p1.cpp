// @description Each component folder under Strata’s ui/primitives/ may contain files only.
static void checkPrimitiveNesting(Strata &project) {
    for (const auto &folder : project.subfolders("ui/primitives"))
        project.restrictNames(__FILE_NAME__, folder, true, {});
}
