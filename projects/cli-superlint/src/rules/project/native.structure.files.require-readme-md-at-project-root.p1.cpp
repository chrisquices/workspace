// @description Require a regular README.md directly inside the project.
static void requireReadme(const Path &root, Json &report) {
    if (!fs::is_regular_file(fs::symlink_status(root / "README.md")))
        issue(report, "violations", __FILE_NAME__, "README.md", "Create README.md at the project root.");
}
