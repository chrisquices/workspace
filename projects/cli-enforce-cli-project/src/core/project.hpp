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
#include <utility>
#include <stdexcept>

namespace cli {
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
    Json data;
    map<string, int> position, keyLines;
    vector<int> comments, folded, properties;
    vector<size_t> foldMarkers;
    string text;
    bool bom = false;
    int line(string key) const;
};
Document parse(const string &text);
bool hasExpressions(const Json &value);
Json resolve(const Json &doc, const Json &values = Json::object());
void validateSchema(const Document &doc);
void validateExample(const Json &doc, const Strings &args);
struct Output {
    int status;
    string out, err;
};
Output launch(const Path &binary, const string &arg, bool isolated = false);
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
    map<string, string> text, scanText;
    map<string, Strings> helpSections;
    optional<string> contractError;
    optional<string> binaryError;
    map<string, Syntax> syntax;
    map<string, Output> outputs;
    optional<Document> contract;
    optional<vector<Slice>> slices;
    Json findings = Json::array();
    explicit Project(Path project);
    void inventory();
    int lineAt(const File &file, size_t offset);
    map<string, vector<size_t>> lineBreaks;
    bool validRoot() const;
    bool dir(const string &name) const;
    bool file(const string &name) const;
    void fail(string message, string path = "", int line = 0, string suggestion = "");
    void requireFile(string path);
    void only(const string &folder, bool folders);
    void source(const function<void(const File &, const string &)> &fn, bool runtime = false);
    void scan(const Strings &patterns, string suggestion, bool runtime = false);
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
    void repair();
    Json run();
};
struct Rule {
    string name;
    int priority;
    string description;
    void (*check)(Project &);
    bool repairable, needsContract;
};
const vector<Rule> &rules();
inline const Names nativeExtensions = {".cpp", ".mm",  ".hpp", ".c",  ".h",   ".cc",
                                       ".cxx", ".hxx", ".m",   ".hh", ".inc", ".metal"};
inline const Names folders = {"core", "helpers", "img", "models", "rules", "runtimes", "tools"};
inline const Names rootFiles = {".gitignore", "README.md", "contract.yaml"};
inline const string unknown = "--invalid-cli-project-option";
Strings flags(const string &entry);
bool invocation(const string &entry, const string &executable);
Json response(const string &text);
}
