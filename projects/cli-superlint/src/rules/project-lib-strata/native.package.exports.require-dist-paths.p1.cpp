// @description Every Strata package export target must point inside ./dist/.
static void requireDistExports(Strata &project) {
    if (!project.package.contains("exports")) return;
    const auto targets = project.package.at("exports").flatten();
    for (const auto &[key,target] : targets.items()) {
        if (target.is_null()) continue;
        if (target.is_string()) {
            const auto &value = target.get_ref<const string&>();
            Path path(value);
            if (value.starts_with("./dist/") && path.has_filename() && value.find('\\') == string::npos &&
                find(path.begin(),path.end(),"..") == path.end() && path.filename() != ".") continue;
        }
        project.violation(__FILE_NAME__, "package.json", "Invalid exports" + key + " target.",
                          "Point the export inside ./dist/.");
    }
}
