// @description Libraries must be directly inside workspace/projects.
static void checkLocation(const Path &path, Json &result) {
    auto parent = path.parent_path();
    if (parent.filename() == "projects" && parent.parent_path().filename() == "workspace") {
        ++result["passed"].get_ref<Json::number_integer_t&>();
        return;
    }
    result["violations"].push_back({{"path","."},{"line",nullptr},{"fixed",false},
        {"rule","lib.require-projects-parent"},{"message","Library is outside workspace/projects."},
        {"suggestion","Move the library directly under workspace/projects."}});
}
