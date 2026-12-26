#include "project.hpp"
#include <unistd.h>
#include <sys/stat.h>
#include <copyfile.h>
#include <fnmatch.h>
#include <fcntl.h>
#include <cerrno>
#include <cstring>
#define PCRE2_CODE_UNIT_WIDTH 8
#include <pcre2.h>
namespace cli {
namespace {
struct Descriptor {
    int fd;
    explicit Descriptor(int fd) : fd(fd) {}
    Descriptor(const Descriptor &) = delete;
    ~Descriptor() {
        if (fd >= 0)
            close(fd);
    }
};
string readText(const Path &path, bool source, size_t limit) {
    Descriptor file(open(path.c_str(), O_RDONLY | O_NOFOLLOW | O_NONBLOCK | O_CLOEXEC));
    struct stat info{};
    if (file.fd < 0 || fstat(file.fd, &info) || !S_ISREG(info.st_mode))
        throw runtime_error("Cannot open regular file " + path.string());
    string value;
    char buf[16384];
    for (;;) {
        checkCancellation();
        auto n = ::read(file.fd, buf, sizeof(buf));
        if (n == 0)
            return value;
        if (n < 0) {
            if (errno == EINTR)
                continue;
            throw runtime_error("Cannot read " + path.string());
        }
        if (source && value.empty() && memchr(buf, 0, n))
            return {};
        if (size_t(n) > limit - value.size())
            throw runtime_error("Text scan exceeds the available " + to_string(limit) + " bytes for " +
                                path.string());
        value.append(buf, n);
    }
}
}
string read(const Path &path) { return readText(path, false, maxTextBytes); }
string trim(string s) {
    auto first = s.find_first_not_of(" \t\n\r");
    return first == string::npos ? "" : s.substr(first, s.find_last_not_of(" \t\n\r") - first + 1);
}
Strings lines(const string &s) {
    istringstream input(s);
    Strings out;
    for (string line; getline(input, line);) {
        if (line.ends_with('\r'))
            line.pop_back();
        out.push_back(line);
    }
    return out;
}
string join(const Strings &list, const string &sep) {
    string out;
    for (size_t i = 0; i < list.size(); ++i) {
        if (i)
            out += sep;
        out += list[i];
    }
    return out;
}
vector<Match> matches(const string &s, const string &pattern, bool firstOnly) {
    using Compiled = unique_ptr<pcre2_code, decltype(&pcre2_code_free)>;
    static map<string, Compiled> patterns;
    auto it = patterns.find(pattern);
    if (it == patterns.end()) {
        int err;
        size_t offset;
        auto *re = pcre2_compile((PCRE2_SPTR)pattern.data(), pattern.size(), 0, &err, &offset, nullptr);
        if (!re)
            throw runtime_error("Invalid expression at " + to_string(offset) + ": " + pattern);
        // Matching remains available through PCRE2's interpreter if JIT is unavailable.
        pcre2_jit_compile(re, PCRE2_JIT_COMPLETE);
        it = patterns.emplace(pattern, Compiled(re, pcre2_code_free)).first;
    }
    auto *re = it->second.get();
    unique_ptr<pcre2_match_data, decltype(&pcre2_match_data_free)> data(
        pcre2_match_data_create_from_pattern(re, nullptr), pcre2_match_data_free);
    if (!data)
        throw bad_alloc();
    vector<Match> result;
    for (size_t pos = 0; pos <= s.size();) {
        int n = pcre2_match(re, (PCRE2_SPTR)s.data(), s.size(), pos, 0, data.get(), nullptr);
        if (n == PCRE2_ERROR_NOMATCH)
            break;
        if (n < 0)
            throw runtime_error("Expression match failed: " + to_string(n));
        if (result.size() >= 100000)
            throw runtime_error("Too many matches in one input.");
        auto *offsets = pcre2_get_ovector_pointer(data.get());
        Match m{offsets[0], {}};
        for (int i = 0; i < n; i++)
            m.groups.push_back(offsets[2 * i] == PCRE2_UNSET
                                   ? ""
                                   : s.substr(offsets[i * 2], offsets[i * 2 + 1] - offsets[i * 2]));
        result.push_back(move(m));
        if (firstOnly)
            break;
        pos = max(offsets[1], offsets[0] + 1);
    }
    return result;
}
bool contains(const string &s, const string &pattern) { return !matches(s, pattern, true).empty(); }
Project::Project(Path path) : root(move(path)) {
    executable = root.filename().string();
    if (executable.starts_with("cli-"))
        executable.erase(0, 4);
    if (executable == "." || executable == "..")
        executable.clear();
    binary = root / "dist" / executable;
    inventory();
}
bool Project::validRoot() const {
    return root.parent_path().filename() == "projects" &&
           root.parent_path().parent_path().filename() == "workspace";
}
void Project::inventory() {
    files.clear();
    const bool cli = root.filename().string().starts_with("cli-");
    for (fs::recursive_directory_iterator it(root), end; it != end; ++it) {
        checkCancellation();
        if (files.size() >= 500000)
            throw runtime_error("Project exceeds the 500000 entry scan limit.");
        auto type = it->symlink_status();
        string name = it->path().lexically_relative(root);
        const auto leaf = it->path().filename();
        if (name == ".git" || name == ".github" ||
            (!cli && (leaf == "node_modules" || leaf == "vendor" || leaf == "dist" ||
                      leaf == "build" || name == "storage" || name == "bootstrap/cache")))
            it.disable_recursion_pending();
        files.push_back({name, fs::is_directory(type), fs::is_regular_file(type), fs::is_symlink(type)});
    }
    sort(files.begin(), files.end(), [](auto &a, auto &b) { return a.path < b.path; });
}
static bool entryIs(const vector<File> &files, const string &name, bool File::*kind) {
    auto it = lower_bound(files.begin(), files.end(), name,
                          [](const File &f, const string &path) { return f.path < path; });
    return it != files.end() && it->path == name && (*it).*kind;
}
bool Project::dir(const string &name) const { return entryIs(files, name, &File::directory); }
bool Project::file(const string &name) const { return entryIs(files, name, &File::regular); }
void Project::fail(string message, string path, int line, string suggestion) {
    if (findings.size() >= 10000)
        throw runtime_error("Too many findings for " + rule->name);
    findings.push_back({{"rule", rule->name},
                        {"priority", rule->priority},
                        {"path", path.empty() ? target : path},
                        {"line", line ? Json(line) : Json(nullptr)},
                        {"message", message},
                        {"suggestion", suggestion.empty() ? rule->description : suggestion},
                        {"fixed", false}});
}
void Project::requireFile(string name) {
    if (!file(name))
        fail(name + " is missing or is not a regular file at the project root.", name, 0,
             "Create " + name + " in the project root.");
}
void Project::only(const string &folder, bool dirs) {
    for (auto &f : files)
        if (Path(f.path).parent_path() == folder && !(dirs ? f.directory : f.regular))
            fail(folder + (dirs ? " accepts only folders." : " accepts only regular files."), f.path, 0,
                 dirs ? "Place this entry inside a named subfolder."
                      : "Move this entry outside " + folder + ".");
}
const Document &Project::doc() {
    if (contractError)
        throw Invalid(*contractError);
    if (!contract) {
        if (!file("contract.yaml"))
            throw Invalid("Expected a regular contract.yaml file.");
        try {
            contract = parse(read(root / "contract.yaml"));
        } catch (const Invalid &e) {
            contractError = e.what();
            throw;
        }
    }
    return *contract;
}
const vector<Slice> &Project::architectures() {
    if (binaryError)
        throw Invalid(*binaryError);
    if (!slices) {
        try {
            slices = inspectBinary(binary);
        } catch (const Invalid &e) {
            binaryError = e.what();
            throw;
        }
    }
    return *slices;
}
int Project::lineAt(const File &file, size_t offset) {
    auto [it, fresh] = lineBreaks.try_emplace(file.path);
    auto &breaks = it->second;
    if (fresh) {
        const auto &raw = text.at(file.path);
        for (size_t i = raw.find('\n'); i != string::npos; i = raw.find('\n', i + 1))
            breaks.push_back(i);
    }
    return 1 + (lower_bound(breaks.begin(), breaks.end(), offset) - breaks.begin());
}
void Project::source(const function<void(const File &, const string &)> &fn, bool runtime, bool buildOnly) {
    const bool cli = root.filename().string().starts_with("cli-");
    static const Names sourceExtensions = {
        ".js", ".jsx", ".cjs", ".mjs", ".ts", ".tsx", ".cts", ".mts", ".vue", ".html", ".astro",
        ".css", ".scss", ".php", ".swift", ".metal", ".py", ".sh", ".bash", ".zsh", ".rb", ".go", ".rs"
    };
    for (auto &f : files) {
        checkCancellation();
        if (!f.regular)
            continue;
        if (buildOnly) {
            if (f.path != "build.sh" && !f.path.starts_with("src/tools/"))
                continue;
            if (!f.path.ends_with(".py") && !f.path.ends_with(".sh") && !f.path.ends_with(".bash") &&
                !f.path.ends_with(".zsh") && Path(f.path).has_extension())
                continue;
        } else if (cli) {
            if (!f.path.starts_with("src/") || assetPath(f.path) || f.path.ends_with(".md") ||
                (runtime && f.path.starts_with("src/tools/")))
                continue;
        } else {
            const auto ext = Path(f.path).extension().string();
            if (f.path == "deploy.sh" || (!nativeSource(ext) && !sourceExtensions.contains(ext)))
                continue;
        }
        auto [it, fresh] = text.try_emplace(f.path);
        if (fresh) {
            try {
                it->second = readText(root / f.path, true, min(maxTextBytes, maxSourceBytes - sourceBytes));
                sourceBytes += it->second.size();
            } catch (const runtime_error &error) {
                sourceErrors.emplace(f.path, error.what());
            }
        }
        if (!it->second.empty())
            fn(f, it->second);
    }
}
void Project::scan(const Strings &patterns, string suggestion, bool runtime, bool buildOnly) {
    source(
        [&](auto &f, const string &raw) {
            auto [it, fresh] = scanText.try_emplace(f.path);
            auto &s = it->second;
            if (fresh) {
                s = raw;
                // Preserve C/C++ preprocessor directives and offsets in the original file.
                const bool cpp = nativeSource(Path(f.path).extension());
                auto comments = cpp ? R"((?m)^[ \t]*//.*)" : R"((?m)^[ \t]*(?:#|//).*)";
                for (auto &m : matches(s, comments))
                    fill_n(s.begin() + m.offset, m.groups[0].size(), ' ');
                for (auto &m : matches(s, R"(\\\r?\n)"))
                    fill_n(s.begin() + m.offset, m.groups[0].size(), ' ');
            }
            set<int> found;
            for (auto &pattern : patterns)
                for (auto &m : matches(s, pattern))
                    found.insert(lineAt(f, m.offset));
            for (int line : found)
                fail(rule->description, f.path, line, suggestion);
        },
        runtime, buildOnly);
}
void Project::native(const string &suffix, const function<void(const string &, const Syntax &)> &fn) {
    source(
        [&](auto &f, auto &s) {
            if (!f.path.ends_with(suffix))
                return;
            if (!syntax.contains(f.path))
                syntax.emplace(f.path, inspectSyntax(f.path, s));
            fn(f.path, syntax.at(f.path));
        },
        true);
}

// Stage the entire repair beside the target. New files must never replace an existing entry.
static void publish(const Path &path, const optional<string> &original, const string &updated) {
    if (original && *original == updated)
        return;
    Descriptor old(original ? open(path.c_str(), O_RDONLY | O_NOFOLLOW | O_NONBLOCK | O_CLOEXEC) : -1);
    struct stat before{}, now{};
    if (original &&
        (old.fd < 0 || fstat(old.fd, &before) || !S_ISREG(before.st_mode) || before.st_nlink != 1 ||
         before.st_uid != geteuid() || (before.st_mode & 07000) || access(path.c_str(), W_OK)))
        throw runtime_error("Cannot safely edit " + path.string());
    string tmp = path.string() + ".XXXXXX";
    Descriptor staged(mkstemp(tmp.data()));
    if (staged.fd < 0)
        throw runtime_error("Cannot stage " + path.string());
    try {
        for (size_t pos = 0; pos < updated.size();) {
            checkCancellation();
            auto n = write(staged.fd, updated.data() + pos, updated.size() - pos);
            if (n <= 0)
                throw runtime_error("Write failed for " + path.string());
            pos += n;
        }
        if (original &&
            (fcopyfile(old.fd, staged.fd, nullptr, COPYFILE_ACL | COPYFILE_XATTR) ||
             fchown(staged.fd, before.st_uid, before.st_gid) || fchmod(staged.fd, before.st_mode & 0777)))
            throw runtime_error("Cannot preserve metadata for " + path.string());
        if (fsync(staged.fd))
            throw runtime_error("Cannot flush " + path.string());
        checkCancellation();
        if (original) {
            if (read(path) != *original || lstat(path.c_str(), &now) || before.st_dev != now.st_dev ||
                before.st_ino != now.st_ino || now.st_nlink != 1 ||
                before.st_ctimespec.tv_sec != now.st_ctimespec.tv_sec ||
                before.st_ctimespec.tv_nsec != now.st_ctimespec.tv_nsec)
                throw runtime_error("File changed during repair: " + path.string());
            fs::rename(tmp, path);
        } else if (renamex_np(tmp.c_str(), path.c_str(), RENAME_EXCL)) {
            throw runtime_error("Cannot create " + path.string());
        }
    } catch (...) {
        unlink(tmp.c_str());
        throw;
    }
}
void Project::ignore(bool apply) {
    Path path = root / ".gitignore";
    const bool usesDist = dir("dist") || root.filename().string().starts_with("cli-");
    if (apply && !fs::exists(fs::symlink_status(path))) {
        publish(path, nullopt, usesDist ? "/dist/\n" : "");
        return;
    }
    if (!usesDist)
        return;
    if (!file(".gitignore"))
        return;
    auto s = read(path);
    bool ignored = false;
    for (auto pattern : lines(s)) {
        if (pattern.starts_with("\xef\xbb\xbf"))
            pattern.erase(0, 3);
        while (pattern.ends_with(" "))
            pattern.pop_back();
        if (pattern.empty() || pattern.front() == '#')
            continue;
        bool negate = pattern.front() == '!';
        if (negate)
            pattern.erase(0, 1);
        if (pattern.starts_with('/'))
            pattern.erase(0, 1);
        if (pattern.starts_with("**/"))
            pattern.erase(0, 3);
        if (pattern.ends_with('/'))
            pattern.pop_back();
        if (fnmatch(pattern.c_str(), "dist", FNM_PATHNAME) == 0)
            ignored = !negate;
    }
    if (ignored)
        return;
    if (!apply) {
        fail("Add /dist/ to the root .gitignore after any conflicting patterns.", ".gitignore");
        return;
    }
    string nl = s.find("\r\n") == string::npos ? "\n" : "\r\n";
    publish(path, s, s + (s.empty() || s.ends_with('\n') ? "" : nl) + "/dist/" + nl);
}
static string orderedContract(const Document &doc) {
    const auto &data = doc.data;
    const string &raw = doc.text;
    if (!data.is_object() || !data.contains("metadata") || !doc.comments.empty())
        return raw;
    auto rows = lines(raw);
    size_t m = doc.keyLines.at("/metadata") - 1;
    if (m >= rows.size() || rows[m] != "metadata:")
        return raw;
    size_t next = rows.size();
    for (auto &entry : data.items()) {
        size_t start = doc.keyLines.at("/" + entry.key()) - 1;
        if (start > m)
            next = min(next, start);
    }
    string nl = raw.find("\r\n") == string::npos ? "\n" : "\r\n", end = raw.ends_with('\n') ? nl : "";
    if (join(rows, nl) + end != raw)
        return raw;
    const auto &meta = data.at("metadata");
    if (!meta.is_object()) return raw;
    const auto &schema = projectSchema().at("properties").at("metadata");
    // Reorder complete YAML blocks, working from the inside out so line numbers stay valid.
    auto arrange = [&](const Json &fields, const Json &layout, const string &parent, size_t limit) {
        if (!fields.is_object() || fields.empty()) return;
        const string indent(parent == "/metadata" ? 2 : 4, ' ');
        map<string, pair<size_t, size_t>> ranges;
        size_t endLine = limit;
        for (auto it = fields.rbegin(); it != fields.rend(); ++it) {
            const auto &key = it.key();
            size_t line = doc.keyLines.at(parent + "/" + key) - 1;
            if (line >= endLine || !rows[line].starts_with(indent + key + ":")) return;
            ranges[key] = {line, endLine};
            endLine = line;
        }
        Strings sorted;
        for (const auto &item : layout.at("properties").items()) {
            if (!ranges.contains(item.key())) continue;
            auto [begin, end] = ranges.at(item.key());
            sorted.insert(sorted.end(), rows.begin() + begin, rows.begin() + end);
        }
        if (sorted.size() == limit - endLine)
            copy(sorted.begin(), sorted.end(), rows.begin() + endLine);
    };
    size_t limit = next;
    while (limit > m + 1 && trim(rows[limit - 1]).empty()) --limit;
    if (meta.contains("requirements")) {
        size_t after = limit;
        auto following = std::next(meta.find("requirements"));
        if (following != meta.end()) after = doc.keyLines.at("/metadata/" + following.key()) - 1;
        arrange(meta.at("requirements"), schema.at("properties").at("requirements"), "/metadata/requirements", after);
    }
    arrange(meta, schema, "/metadata", limit);
    Strings header(rows.begin() + m, rows.begin() + limit);
    rows.erase(rows.begin() + m, rows.begin() + next);
    while (!rows.empty() && trim(rows.back()).empty()) rows.pop_back();
    string out = join(header, nl);
    if (!rows.empty()) out += nl + nl + join(rows, nl);
    out += end;
    return nlohmann::json(parse(out).data) == nlohmann::json(data) ? out : raw;
}
static bool onlyKeysChanged(const Json &before, const Json &after) {
    if (before.type() != after.type() || before.size() != after.size()) return false;
    if (!before.is_structured()) return before == after;
    auto next = after.begin();
    for (auto it = before.begin(); it != before.end(); ++it, ++next) {
        if (before.is_object() && it.key() != next.key()) {
            auto key = it.key();
            replace(key.begin(), key.end(), '_', '-');
            if (key != next.key()) return false;
        }
        if (!onlyKeysChanged(*it, *next)) return false;
    }
    return true;
}
// A literal block is safe only when its parsed value is identical to the folded block.
static string formattedValues(const Document &doc) {
    if (doc.foldMarkers.empty())
        return orderedContract(doc);
    auto candidate = doc.text;
    for (auto offset : doc.foldMarkers) {
        if (offset >= candidate.size() || candidate[offset] != '>')
            return orderedContract(doc);
        candidate[offset] = '|';
    }
    auto literal = parse(candidate);
    return orderedContract(literal.data == doc.data ? literal : doc);
}
static string formatted(const Document &doc) {
    if (!doc.keyCollision.empty()) return doc.text;
    if (doc.invalidKeys.empty()) return formattedValues(doc);
    string candidate = doc.text;
    for (const auto &key : doc.invalidKeys) {
        if (!key.replacement.empty() && candidate.compare(key.offset, key.name.size(), key.name) == 0)
            candidate.replace(key.offset, key.name.size(), key.replacement);
    }
    const auto renamed = parse(candidate);
    return onlyKeysChanged(doc.data, renamed.data) ? formattedValues(renamed) : doc.text;
}
void Project::repair(const string &group) {
    if (group == "project-cli") {
        if (!dir("src") && !fs::exists(fs::symlink_status(root / "src")))
            fs::create_directory(root / "src");
        if (fs::is_directory(fs::symlink_status(root / "src")) &&
            !fs::exists(fs::symlink_status(root / "src/img")))
            fs::create_directory(root / "src/img");
    }
    if (group == "project")
        ignore(true);
    if (group == "project" && file("contract.yaml")) {
        try {
            auto &d = doc();
            string prefix = d.bom ? "\xef\xbb\xbf" : "";
            auto updated = formatted(d);
            if (updated != d.text) {
                publish(root / "contract.yaml", prefix + d.text, prefix + updated);
                contract.reset();
            }
        } catch (const Invalid &) { /* Invalid YAML is report-only. */
        }
    }
    inventory();
}

Json Project::run(const string &group, const function<void(size_t, size_t, const string &)> &progress) {
    const auto &checks = rules(group);
    Json fixed = Json::array(), violations = Json::array(), errors = Json::array(), skipped = Json::object();
    auto skip = [&](string reason) { skipped[reason] = skipped.value(reason, 0) + 1; };
    auto problem = [&](string msg, string path, string hint) {
        errors.push_back({{"rule", rule ? Json(rule->name) : Json(nullptr)},
                          {"priority", rule ? Json(rule->priority) : Json(nullptr)},
                          {"path", path},
                          {"line", nullptr},
                          {"message", msg},
                          {"suggestion", hint},
                          {"fixed", false}});
    };
    auto evaluate = [&](const Rule &r) {
        checkCancellation();
        rule = &r;
        findings = Json::array();
        target = ".";
        if (r.name.starts_with("native.source."))
            target = "src";
        if (r.name.starts_with("native.source.contract."))
            target = "contract.yaml";
        if (r.name.starts_with("native.binary.") || r.name.starts_with("native.behavior."))
            target = "dist/" + executable;
        try {
            r.check(*this);
        } catch (const Invalid &e) {
            fail(e.what());
        }
    };
    map<string, Json> original;
    const bool hasContract = file("contract.yaml");
    if (validRoot() && !executable.empty()) {
        for (auto &r : checks)
            if (r.repairable && (hasContract || !r.needsContract)) {
                try {
                    evaluate(r);
                    if (!findings.empty())
                        original[r.name] = findings;
                } catch (const exception &) { /* Report execution errors during the final pass. */
                }
            }
        rule = nullptr;
        if (!original.empty())
            try {
                repair(group);
            } catch (const exception &e) {
                problem(e.what(), ".", "Check write access and retry.");
                inventory();
            }
    }
    bool built = group == "project-cli" && fs::exists(fs::symlink_status(root / "dist"));
    bool inspectable = built && dir("dist") && file("dist/" + executable) && fs::file_size(binary);
    bool usable = inspectable && fs::file_size(binary) <= maxBinaryBytes && access(binary.c_str(), X_OK) == 0;
    int passed = 0;
    size_t index = 0;
    for (auto &r : checks) {
        if (progress) progress(index++, checks.size(), r.name);
        bool distribution = r.name.starts_with("native.binary.distribution.");
        bool launches = r.name.starts_with("native.behavior.") ||
                        r.name.starts_with("native.binary.distribution.require-standalone-");
        if (contractError && r.needsContract && r.name.find(".require-project-contract-to-match-schema.") == string::npos) {
            skip("Invalid contract.yaml");
            continue;
        }
        if (r.needsContract && !hasContract) {
            skip("No regular contract.yaml");
            continue;
        }
        if (launches || r.name.starts_with("native.binary.")) {
            if (!built) {
                skip("No dist folder");
                continue;
            }
            if ((!inspectable && !distribution) || (!usable && launches)) {
                skip("No usable executable");
                continue;
            }
        }
        try {
            evaluate(r);
            if (!findings.empty()) {
                for (auto &item : findings)
                    violations.push_back(item);
            } else if (original.contains(r.name)) {
                for (auto item : original.at(r.name)) {
                    item["fixed"] = true;
                    fixed.push_back(item);
                }
            } else
                ++passed;
        } catch (const exception &e) {
            problem(e.what(), target, "Resolve the check error and rerun the linter.");
        }
    }
    rule = nullptr;
    for (auto &[path, message] : sourceErrors)
        problem(message, path,
                "Make the source readable or move large assets into a dedicated asset folder.");
    auto location = [](const Json &a, const Json &b) {
        for (auto key : {"priority", "rule", "path", "line", "message"})
            if (a.at(key) != b.at(key))
                return a.at(key) < b.at(key);
        return false;
    };
    for (auto list : {&fixed, &violations, &errors})
        stable_sort(list->begin(), list->end(), location);
    checkCancellation();
    return {{"project", root.string()}, {"total", checks.size()},  {"passed", passed}, {"skipped", skipped},
            {"fixed", fixed},           {"violations", violations}, {"errors", errors}};
}
}
