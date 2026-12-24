// @description Allow only headless, ui, dist, node_modules, .git and .github folders at the Strata root.
static void checkRootFolders(Strata &project) {
    constexpr string_view allowed[] = {"headless","ui","dist","node_modules",".git",".github"};
    for (const auto &entry : fs::directory_iterator(project.root)) {
        if (!entry.is_directory()) continue;
        auto name = entry.path().filename();
        if (find(begin(allowed),end(allowed),name.string()) == end(allowed))
            project.violation(__FILE_NAME__,name,"Unexpected folder at the Strata root.",
                              "Move the folder outside the project.");
    }
}
