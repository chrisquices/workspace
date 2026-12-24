// @description Strata must contain a regular vite.config.ts file at its root.
static void requireViteConfig(Strata &project) {
    if (!fs::is_regular_file(fs::symlink_status(project.root / "vite.config.ts")))
        project.violation(__FILE_NAME__, "vite.config.ts", "Missing regular vite.config.ts file.", "Add vite.config.ts at the project root.");
}
