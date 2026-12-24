#include "project.hpp"
#include "skill_directories.hpp"
namespace workspace {
struct SkillRule {
    const char *file;
    void (*check)(const Skills &, const Report &);
    bool (*fix)(const Path &);
};
}
#include "skill-rules.hpp"


namespace cli {
void checkSkill(const Path &path, Json &report) {
    workspace::Skills index(path);
    for (const auto &rule : workspace::checks) {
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
            if (!fixes.empty()) index = workspace::Skills(path);
        }
        auto before = report["violations"].size();
        rule.check(index,[&](const Path &file,const string &text){record("violations",file,text);});
        if (before == report["violations"].size()) ++report["passed"].get_ref<Json::number_integer_t&>();
    }
}
}
