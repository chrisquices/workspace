#pragma once
#include "native_syntax.hpp"
#include <nlohmann/json.hpp>
#include <filesystem>
#include <fstream>
#include <map>
#include <optional>
#include <set>
#include <string>
#include <vector>
#include <algorithm>
#include <functional>
#include <sstream>
#include <csignal>
#include <cstdint>
#include <utility>
#include <stdexcept>

static_assert(NLOHMANN_JSON_VERSION_MAJOR == 3 && NLOHMANN_JSON_VERSION_MINOR == 12 &&
                  NLOHMANN_JSON_VERSION_PATCH == 0,
              "Install nlohmann_json 3.12.0 for this build.");
namespace cli {
inline volatile sig_atomic_t interrupted = 0;
struct Cancelled {};
inline void checkCancellation() {
    if (interrupted)
        throw Cancelled{};
}
inline constexpr size_t MiB = 1024 * 1024;
inline constexpr size_t maxTextBytes = 32 * MiB;
inline constexpr size_t maxSourceBytes = 256 * MiB;
inline constexpr size_t maxOutputBytes = 16 * MiB;
inline constexpr uint64_t maxBinaryBytes = UINT32_MAX;
namespace fs = std::filesystem;
using namespace std;
using Path = fs::path;
using Json = nlohmann::ordered_json;
using Strings = vector<string>;
using Names = set<string>;
struct Invalid : runtime_error {
    using runtime_error::runtime_error;
};
string read(const Path &file);
string trim(string s);
Strings lines(const string &s);
string join(const Strings &list, const string &sep = ", ");
struct Match {
    size_t offset;
    Strings groups;
};
vector<Match> matches(const string &s, const string &pattern, bool firstOnly = false);
bool contains(const string &s, const string &pattern);
struct Document {
    struct Key {
        string name, replacement;
        size_t offset;
        int line;
    };
    Json data;
    map<string, int> position, keyLines;
    vector<int> comments, folded, properties;
    vector<size_t> foldMarkers;
    vector<Key> invalidKeys;
    string keyCollision;
    string text;
    bool bom = false;
    int line(string key) const;
};
Document parse(const string &text);
const Json &projectSchema();
void validateProjectSchema(const Document &doc);
bool hasExpressions(const Json &value);
Json resolve(const Json &doc, const Json &values = Json::object());
void validateSchema(const Document &doc);
Strings splitCommand(const string &command);
Strings exampleArguments(const Json &doc, const Json &sample);
void visitOptions(const Json &doc, const function<void(const Json &, const string &)> &visit);
void validateExample(const Json &doc, const Strings &args);
struct Output {
    int status;
    string out, err;
};
struct PrivateFolder {
    Path path;
    PrivateFolder();
    PrivateFolder(const PrivateFolder &) = delete;
    ~PrivateFolder();
};
struct Slice {
    string arch;
    bool arm = false, pie = false, mac = false, stack = false, environment = false;
    Strings libraries, search, writable;
};
vector<Slice> inspectBinary(const Path &binary);
bool validSignature(const Path &binary);
struct File {
    string path;
    bool directory, regular, link;
};
struct Rule;
struct Project {
    Path root, binary;
    string executable, target;
    const Rule *rule = nullptr;
    vector<File> files;
    size_t sourceBytes = 0;
    map<string, string> text, scanText, sourceErrors;
    map<string, vector<size_t>> lineBreaks;
    map<string, Strings> helpSections;
    optional<string> contractError;
    optional<string> binaryError;
    map<string, Syntax> syntax;
    map<string, Output> outputs;
    optional<PrivateFolder> standaloneFolder;
    Output launch(const Strings &args, bool isolated = false, bool session = false);
    optional<Document> contract;
    optional<vector<Slice>> slices;
    Json findings = Json::array();
    explicit Project(Path project);
    void inventory();
    int lineAt(const File &file, size_t offset);
    bool validRoot() const;
    bool dir(const string &name) const;
    bool file(const string &name) const;
    void fail(string message, string path = "", int line = 0, string suggestion = "");
    void requireFile(string path);
    void only(const string &folder, bool folders);
    void source(const function<void(const File &, const string &)> &fn, bool runtime = false, bool buildOnly = false);
    void scan(const Strings &patterns, string suggestion, bool runtime = false, bool buildOnly = false);
    void credentials(const Strings &patterns, bool urls);
    void native(const string &suffix, const function<void(const string &, const Syntax &)> &fn);
    const Document &doc();
    void examples(bool markdown);
    void optionKeys(const Names &keys);
    const vector<Slice> &architectures();
    const Output &call(string arg = "--help");
    const Strings &section(const string &label);
    void standalone(const string &arg);
    void ignore(bool apply);
    void repair(const string &group);
    Json run(const string &group, const function<void(size_t, size_t, const string &)> &progress = {});
};
struct Rule {
    string name;
    int priority;
    string description;
    void (*check)(Project &);
    bool repairable, needsContract;
};
const vector<Rule> &rules(const string &group);
inline const Names languages = {".cpp", ".mm", ".hpp", ".metal"};
inline const Names dataExtensions = {".json", ".yaml", ".yml", ".txt", ".md"};
inline bool nativeSource(const string &ext) {
    static const Names otherNative = {".c", ".h", ".cc", ".cxx", ".hxx", ".m", ".hh", ".inc"};
    return languages.contains(ext) || otherNative.contains(ext);
}
inline bool assetPath(const string &path) {
    return path.starts_with("src/img/") || path.starts_with("src/models/") ||
           path.starts_with("src/runtimes/");
}
inline const Names folders = {"core", "helpers", "img", "models", "rules", "runtimes", "tools"};
inline const Names rootFiles = {".gitignore", "README.md", "build.sh", "contract.yaml"};
inline const string unknown = "--invalid-cli-project-option";
inline const string positional = "unexpected-positional-argument";
Strings flags(const string &entry);
bool invocation(const string &entry, const string &executable);
Json response(const string &text);
bool errorResponse(const string &text, const string &id);
string missingValueFlag(Project &project);
}
