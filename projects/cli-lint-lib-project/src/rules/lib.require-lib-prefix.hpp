// @description Library folder names must start with lib- followed by a name.
static void checkPrefix(const Path &path, Json &result) {
    auto name = path.filename().string();
    if (name.starts_with("lib-") && name.size() > 4) {
        ++result["passed"].get_ref<Json::number_integer_t&>();
        return;
    }
    result["violations"].push_back({{"path","."},{"line",nullptr},{"fixed",false},
        {"rule","lib.require-lib-prefix"},{"message","Invalid library folder name."},
        {"suggestion","Use lib- followed by the library name."}});
}
