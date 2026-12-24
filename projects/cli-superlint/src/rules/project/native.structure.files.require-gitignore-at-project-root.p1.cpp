// @description Require a regular .gitignore directly inside the project.
// @autofix
static void requireGitignore(const Path &root, Json &report) {
    auto file = root / ".gitignore";
    if (fs::is_regular_file(fs::symlink_status(file))) return;
    int fd = open(file.c_str(), O_WRONLY | O_CREAT | O_EXCL | O_NOFOLLOW, 0644);
    if (fd >= 0 && close(fd) == 0)
        issue(report, "fixed", __FILE_NAME__, ".gitignore", "Created .gitignore.");
    else
        issue(report, "violations", __FILE_NAME__, ".gitignore", "Create a regular .gitignore at the project root.");
}
