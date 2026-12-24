// @description Strata must contain a regular tsconfig.json file at its root.
static void requireTsConfig(Strata &project) {
    if (!fs::is_regular_file(fs::symlink_status(project.root / "tsconfig.json")))
        project.violation(__FILE_NAME__, "tsconfig.json", "Missing regular tsconfig.json file.", "Add tsconfig.json at the project root.");
}
