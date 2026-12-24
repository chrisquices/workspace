#pragma once

#include <nlohmann/json.hpp>
#include <atomic>
#include <charconv>
#include <csignal>
#include <filesystem>
#include <map>
#include <memory>
#include <mutex>
#include <optional>
#include <set>
#include <string>
#include <string_view>
#include <sys/stat.h>
#include <unistd.h>
#include <vector>

namespace mm {
namespace fs = std::filesystem;
using std::string;
using std::string_view;
using std::vector;
using std::optional;
using std::map;
using std::set;
using J = nlohmann::json;
using Row = std::pair<J, int>;

constexpr size_t MiB = 1 << 20;
constexpr size_t requestLimit = MiB, lineLimit = 32 * MiB, helperLimit = 24 * MiB;
constexpr size_t textLimit = 8 * MiB, totalTextLimit = 16 * MiB, pictureLimit = 16 * MiB;
constexpr size_t depthLimit = 128, pathLimit = 64, graphNodes = 20000, graphEdges = 100000;
constexpr size_t directoryDepth = 64, directoryLimit = 100000;
constexpr int prepareSeconds = 15, readSeconds = 30, writeSeconds = 120, maxWorkers = 8;
constexpr auto schemaId = "metamorph/1";
string normalizerId();
extern volatile sig_atomic_t interrupted;
extern std::atomic_bool stopped;
void checkCancel();
struct Error {
    int exit;
    string code, stage, message, field = {};
    bool retryable = false;
    J json() const;
};
[[noreturn]] void invalid(const string &msg = "Invalid input.");
[[noreturn]] void fieldError(const string &code, const string &field, const string &msg = {});
[[noreturn]] void writeError(const string &code = "verification_failed");
[[noreturn]] void limit(const string &stage = "request");
J parse(string_view text, const string &editableField = {});
bool utf8(string_view text);
string lower(string text);
string str(const J &obj, const string &key, const string &fallback = {});
string scalar(const J &value);
const J &member(const J &obj, const string &key);
optional<double> decimal(const J &value);
template<typename T> optional<T> integer(string_view s) {
    T result{};
    if (s.empty()) return {};
    auto r = std::from_chars(s.data(), s.data()+s.size(), result);
    if (r.ec != std::errc{} || r.ptr != s.data()+s.size()) return {};
    return result;
}
bool oneOf(string_view value, std::initializer_list<string_view> options);
void warn(J &record, string code, string stage, string field = {}, string source = {}, bool partial = true);
J envelope(const string &operation, const string &path);
Row failure(J record, const Error &e);
J schema();
string version();
string extractorId();

struct Part {
    string key;
    size_t index = string::npos;
    bool indexed() const { return index != string::npos; }
};
using Path = vector<Part>;
Path pathOf(string_view s);
string formatPath(const Path &p);
string childKey(const string &parent, const string &key);
const J *at(const J &tree, const Path &path);
const J *lookup(const J &tree, const string &field);
void put(J &tree, const string &field, const J &value);

struct Options {
    string op = "read", output, revision, file, from, role;
    optional<string> json, value;
    vector<string> paths;
    string field;
    int parallel = 1;
    bool raw = false, recursive = false, stdinMode = false, dryRun = false;
    bool mutation() const { return oneOf(op, {"add","set","update","delete","copy"}); }
};
struct Fd {
    int fd;
    explicit Fd(int f = -1) : fd(f) {}
    Fd(const Fd &) = delete;
    Fd &operator=(const Fd &) = delete;
    Fd(Fd &&other) noexcept : fd(std::exchange(other.fd, -1)) {}
    Fd &operator=(Fd &&other) noexcept { std::swap(fd, other.fd); return *this; }
    ~Fd() { if (fd >= 0) close(fd); }
    operator int() const { return fd; }
};
string readAt(int fd, off_t pos, size_t length);
void writeAll(int fd, string_view bytes);
void copyBytes(int src, int dst, off_t start, off_t count);
string sha256(string_view text);
string digestRange(int fd, off_t start, off_t count);
string revision(const struct stat &s);
bool sameFile(const struct stat &a, const struct stat &b);
void localPath(const string &path);
struct Input {
    string path;
    Fd fd;
    struct stat st{};
    explicit Input(string name);
    void check() const;
    J facts(J &record) const;
    string contents(size_t max) const;
    string extension() const;
};
class Runtime {
    std::mutex lock;
    string root;
    Fd directory;
    struct stat rootStat{};
    map<string,struct stat> installed;
    string install(const string &name);
public:
    ~Runtime();
    J run(const string &name, vector<string> args, int media, int output = -1,
          int extra = -1, const J &request = nullptr);
};

struct Chunk {
    off_t pos;
    uint32_t size;
    string kind;
    string keyword;
    size_t prefix = 0;
    bool compressed = false;
    string encodeText(const J &value) const;
};
struct Png {
    vector<Chunk> chunks;
    J text = J::array();
    J header = J::object();
    bool complete = true;
    void scan(int fd, off_t size, J &record);
    void write(int src, int dst, const map<size_t, J> &changes, const J &appends, int xmp) const;
};

struct Evidence {
    J record;
    Png png;
    string format;
    J &raw() { return record.at("raw"); }
    const J &raw() const { return record.at("raw"); }
};
Evidence capture(Runtime &runtime, const Input &file, bool verify = false);
Row replay(const J &record);
Row inspect(Runtime &runtime, const Options &options, const string &path, const string &id = {});

struct Rule {
    string field, type;
    vector<string> sources;
    bool writable;
};
const vector<Rule> &registry();
struct Target {
    string native;
    size_t index = string::npos;
};
struct Token {
    size_t start, end;
    bool quoted = false;
};
struct Recipe {
    string text, workflow;
    Target source, editor;
    map<string, Token> tokens, mirrors;
    set<string> ambiguous;
};
struct Model {
    J data = J::object();
    map<string, vector<Target>> bindings;
    set<string> conflicts;
    Recipe recipe;
    string format;
};
Model normalize(J &record);
void exactNumbers(J &value);
bool expandNativeText(const Model &model,J &data,const Path &path);
void normalizeStreams(const J &probe, Model &model, J &record);
void generation(const J &raw, Model &model, J &record);
bool workflowValid(const J &value);
J capabilities(const Input &file, const Model &model, bool partial);
J operate(Runtime &runtime, const Options &options, const Input &target, Evidence &evidence, Model &model);
}
