// @description Require flat rule files with a runtime prefix, domain, subject, action, priority and matching extension.
static void checkRuleNames(const Path &root, Json &result) {
    static const map<string,string> extensions{{"native","cpp"},{"eslint","js"},{"phpstan","php"},
        {"php-cs-fixer","php"},{"pint","json"},{"rector","php"},{"deptrac","php"}};
    static const regex pattern(R"(^([a-z-]+)\.[a-z0-9-]+\.[a-z0-9-]+\.(ban|require)(-[a-z0-9]+)+\.p[0-9]+\.([a-z]+)$)");
    auto before = result["violations"].size();
    result["total"] = result["total"].get<int>() + 1;
    auto fail = [&](const Path &path) {
        issue(result,"violations",__FILE_NAME__,path.lexically_relative(root).string(),
              "Use rules/<group>/<runtime>.<domain>.<subject>.<action>.p<number>.<extension>.");
    };
    auto base = root / "src/rules";
    if (!fs::is_directory(fs::symlink_status(base))) fail(base);
    else for (auto &group : fs::directory_iterator(base)) {
        if (!fs::is_directory(group.symlink_status())) { fail(group.path()); continue; }
        for (auto &entry : fs::directory_iterator(group.path())) {
            string file = entry.path().filename();
            smatch parts;
            if (!fs::is_regular_file(entry.symlink_status()) || !regex_match(file,parts,pattern) ||
                !extensions.contains(parts[1].str()) || extensions.at(parts[1].str()) != parts[4].str())
                fail(entry.path());
        }
    }
    if (before==result["violations"].size()) result["passed"] = result["passed"].get<int>()+1;
}
