// @description Vue filenames under Strata’s ui/ must use PascalCase, such as MusicPlayer.vue.
static void checkVueNames(Strata &project) {
    if (!project.directory("ui")) return;
    static const regex pascalCase("[A-Z][A-Za-z0-9]*");
    for (const auto &entry : fs::recursive_directory_iterator(project.root / "ui")) {
        const auto &path = entry.path();
        if (path.extension() == ".vue" && !entry.is_directory() && !regex_match(path.stem().string(), pascalCase))
            project.violation(__FILE_NAME__,path.lexically_relative(project.root),
                              "Invalid Vue filename.","Use PascalCase, such as MusicPlayer.vue.");
    }
}
