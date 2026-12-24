// @description When a library has package.json, its name must exactly match the library folder name.
static void checkPackageName(const Path &path, Json &result, const Json &package) {
    ++result["total"].get_ref<Json::number_integer_t&>();
    auto name = path.filename().string();
    if (package.is_object() && package.contains("name") && package["name"] == name) {
        ++result["passed"].get_ref<Json::number_integer_t&>();
        return;
    }
    result["violations"].push_back({{"path","package.json"},{"line",nullptr},{"fixed",false},
        {"rule","lib.package.identity.require-package-name-to-match-folder"},
        {"message",package.is_object() ? "Package name must match the library folder." : "Cannot read a JSON object from package.json."},
        {"suggestion","Use a regular package.json file with name set to " + name + "."}});
}
