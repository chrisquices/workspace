// @description Allow only primitives, blocks, css and fonts folders directly inside Strata’s ui/.
static void checkUiFolders(Strata &project) {
    project.restrictNames(__FILE_NAME__, "ui", true, {"primitives","blocks","css","fonts"});
}
