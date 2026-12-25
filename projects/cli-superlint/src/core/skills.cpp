#include "project.hpp"
#include "skill_directories.hpp"
namespace workspace {
struct DirectoryRule {
    const char *file;
    void (*check)(const Skills &, const Report &);
    bool (*fix)(const Path &);
};
}
#include "workspace-rules.hpp"
#include "skill-rules.hpp"
#include <span>


namespace cli {
void checkDirectory(const Path &path, Json &report, bool workspaceRoot) {
    workspace::Skills index(path, workspaceRoot);
    using Checks = std::span<const workspace::DirectoryRule>;
    auto checks = workspaceRoot ? Checks(workspace::workspaceChecks) : Checks(workspace::skillChecks);
    for (const auto &rule : checks) {
        checkCancellation();
        ++report["total"].get_ref<Json::number_integer_t&>();
        auto record = [&](const char *key, const Path &file, const string &message) {
            report[key].push_back({{"path",file.lexically_relative(path).string()},{"message",message},
                {"rule",rule.file},{"fixed",string(key)=="fixed"},{"line",nullptr},{"suggestion",""}});
        };
        if (rule.fix) {
            map<Path,string> fixes;
            rule.check(index,[&](const Path &file,const string &text){ fixes.emplace(file,text); });
            for (const auto &[file,text] : fixes) {
                try {
                    if (rule.fix(file)) record("fixed",file,text);
                } catch (const fs::filesystem_error &error) {
                    record("errors",file,error.what());
                }
            }
            if (!fixes.empty()) index = workspace::Skills(path, workspaceRoot);
        }
        auto before = report["violations"].size();
        rule.check(index,[&](const Path &file,const string &text){record("violations",file,text);});
        if (before == report["violations"].size()) ++report["passed"].get_ref<Json::number_integer_t&>();
    }
}
}
