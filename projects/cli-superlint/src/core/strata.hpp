#pragma once

struct Strata {
    const Path &root;
    Json &report;

    const Json &package;
    const Json &typescript;

    string script(const string &name) const {
        if (!package.contains("scripts")) return {};
        const auto &scripts = package.at("scripts");
        if (!scripts.contains(name) || !scripts.at(name).is_string()) return {};
        return scripts.at(name).get<string>();
    }

    void requireCompilerOption(const Path &file, const string &name, const Json &expected) {
        if (typescript.contains("compilerOptions")) {
            const auto &options = typescript.at("compilerOptions");
            if (options.contains(name) && options.at(name) == expected) return;
        }
        violation(file,"tsconfig.json","Incorrect or missing compilerOptions." + name + ".",
                  "Set compilerOptions." + name + " to " + expected.dump() + ".");
    }

    void violation(const Path &file, const Path &relative, string message, string suggestion) {
        report["violations"].push_back({{"path",relative.string()},{"line",nullptr},{"fixed",false},
            {"rule",file.filename().string()},{"message",message},{"suggestion",suggestion}});
    }

    bool directory(const Path &relative) const {
        Path path = root;
        for (const auto &part : relative) {
            path /= part;
            if (!fs::is_directory(fs::symlink_status(path))) return false;
        }
        return true;
    }

    void requireDirectory(const Path &file, const Path &relative) {
        if (!directory(relative))
            violation(file,relative,"Required directory is missing.","Create " + relative.string() + "/.");
    }

    void requireEntries(const Path &file, const Path &parent) {
        if (!directory(parent)) return;
        for (const auto &entry : fs::directory_iterator(root / parent)) {
            if (!entry.is_directory()) continue;
            auto index = entry.path() / "index.ts";
            if (entry.is_symlink() || !fs::is_regular_file(fs::symlink_status(index)))
                violation(file,index.lexically_relative(root),"Missing local entry point.",
                          "Provide a regular index.ts inside this project folder.");
        }
    }

    void restrictNames(const Path &file, const Path &parent, bool folders,
                       initializer_list<string_view> allowed) {
        if (!directory(parent)) return;
        for (const auto &entry : fs::directory_iterator(root / parent)) {
            auto name = entry.path().filename();
            if (name == ".DS_Store" || entry.is_directory() != folders) continue;
            if (find(allowed.begin(),allowed.end(),name.string()) == allowed.end())
                violation(file,parent / name,folders ? "Unexpected folder." : "Unexpected file.",
                          "Move this item out of this directory.");
        }
    }

    void restrictExtensions(const Path &file, const Path &parent, initializer_list<string_view> allowed) {
        if (!directory(parent)) return;
        string formats;
        for (auto ext : allowed) {
            if (!formats.empty()) formats += " or ";
            formats += ext;
        }
        for (const auto &entry : fs::recursive_directory_iterator(root / parent)) {
            if (entry.is_directory() || entry.path().filename() == ".DS_Store") continue;
            auto ext = entry.path().extension().string();
            if (find(allowed.begin(),allowed.end(),ext) == allowed.end())
                violation(file,entry.path().lexically_relative(root),"Unexpected file type.",
                          "Only " + formats + " files are allowed here.");
        }
    }

    vector<Path> subfolders(const Path &parent) const {
        vector<Path> folders;
        if (directory(parent))
            for (const auto &entry : fs::directory_iterator(root / parent))
                if (fs::is_directory(entry.symlink_status()))
                    folders.push_back(parent / entry.path().filename());
        return folders;
    }

    void requireKebabNames(const Path &file, const Path &parent) {
        static const regex kebab("[a-z0-9]+(-[a-z0-9]+)*");
        for (const auto &folder : subfolders(parent))
            if (!regex_match(folder.filename().string(), kebab))
                violation(file,folder,"Invalid folder name.","Use lowercase kebab-case.");
    }

    void requireFileInSubfolders(const Path &file, const Path &parent, const string &extension) {
        for (const auto &folder : subfolders(parent)) {
            bool found = false;
            for (const auto &entry : fs::directory_iterator(root / folder)) {
                if (entry.path().extension() == extension && fs::is_regular_file(entry.symlink_status())) {
                    found = true;
                    break;
                }
            }
            if (!found)
                violation(file,folder,"Missing " + extension + " file.","Add a " + extension + " file directly inside this folder.");
        }
    }

    void check(void (*rule)(Strata &)) {
        ++report["total"].get_ref<Json::number_integer_t&>();
        auto before = report["violations"].size();
        rule(*this);
        if (report["violations"].size() == before)
            ++report["passed"].get_ref<Json::number_integer_t&>();
    }
};
