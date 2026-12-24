#include "mm.hpp"
#include <cmath>
#include <cstdlib>
#include <unordered_set>

namespace mm {
volatile sig_atomic_t interrupted = 0;
std::atomic_bool stopped = false;

void checkCancel() {
    if (interrupted || stopped) throw Error{130, "interrupted", "request", "Processing was interrupted."};
}

J Error::json() const {
    J obj = {{"id",code},{"stage",stage},{"message",message},{"retryable",retryable}};
    if (!field.empty()) obj["field"] = field;
    return obj;
}

[[noreturn]] void invalid(const string &msg) {
    throw Error{1, "invalid_request", "request", msg};
}

[[noreturn]] void fieldError(const string &code, const string &field, const string &msg) {
    static const map<string,string> messages = {
        {"field_missing","The requested field is absent."},
        {"invalid_field","Invalid field path."},
        {"invalid_resource","The supplied resource is invalid or unsupported."},
        {"ambiguous_target","The field does not have a unique, consistent target."},
        {"type_mismatch","The supplied type or value is incompatible with the field."},
        {"read_only","This field is read-only."}
    };
    auto it = messages.find(code);
    string reason = it == messages.end() ? "The operation is not supported for this field." : it->second;
    throw Error{7, code, "request", msg.empty() ? reason : msg, field};
}

[[noreturn]] void writeError(const string &code) {
    static const map<string,string> reasons = {
        {"commit_uncertain","Publication may have succeeded. Reread the revision before retrying."},
        {"stale_revision","The target revision has changed."},
        {"output_exists","The output must be a new file."},
        {"write_conflict","Cannot safely replace or lock this file."},
        {"publication_failed","The output could not be published."},
        {"write_failed","Could not write the staged file."},
        {"verification_failed","Could not verify the staged result."}
    };
    throw Error{8, code, "write", reasons.at(code)};
}

[[noreturn]] void limit(const string &stage) {
    throw Error{6, "resource_limit", stage, "A resource limit was exceeded."};
}

bool utf8(string_view text) {
    // Strict UTF-8 including the restrictions on overlongs and surrogates.
    for (size_t i = 0; i < text.size();) {
        unsigned char b = text[i++];
        if (b < 0x80) continue;
        if (b < 0xc2 || b > 0xf4) return false;
        size_t n = b < 0xe0 ? 1 : b < 0xf0 ? 2 : 3;
        if (n > text.size()-i) return false;
        unsigned char next = text[i];
        if ((b == 0xe0 && next < 0xa0) || (b == 0xed && next >= 0xa0) ||
            (b == 0xf0 && next < 0x90) || (b == 0xf4 && next >= 0x90)) return false;
        while (n--) if ((text[i++] & 0xc0) != 0x80) return false;
    }
    return true;
}

// Compare a decimal literal with its shortest serialized representation,
// ignoring notation and trailing zeros but never rounding the original.
static std::pair<string,int64_t> decimalParts(string_view text) {
    auto e=text.find_first_of("eE");
    int64_t exponent=0;
    if (e!=text.npos) {
        auto rest=text.substr(e+1);
        if (rest.starts_with("+")) rest.remove_prefix(1);
        auto n=integer<int>(rest);
        if (!n) invalid("Invalid decimal exponent.");
        exponent=*n;
    }
    string digits(text.substr(0,e));
    bool minus=digits.starts_with("-");
    if (minus) digits.erase(0,1);
    auto dot=digits.find('.');
    if (dot!=digits.npos) {
        exponent-=int64_t(digits.size()-dot-1);
        digits.erase(dot,1);
    }
    digits.erase(0,digits.find_first_not_of('0'));
    if (digits.empty()) return {"0",0};
    while (digits.ends_with('0')) {digits.pop_back();++exponent;}
    return {minus?"-"+digits:digits,exponent};
}

J parse(string_view text,const string &editableField) {
    if (text.find('\0')!=string_view::npos) invalid("NUL outside a JSON escape.");
    // nlohmann promotes overflowing integers to double. Reject them before
    // conversion so an unrelated edit cannot round a saved identifier.
    for (size_t i = 0; i < text.size(); ++i) {
        if (text[i] == '"') {
            while (++i < text.size() && text[i] != '"') if (text[i] == '\\') ++i;
        } else if (text[i] == '-' || (text[i] >= '0' && text[i] <= '9')) {
            size_t start = i;
            while (i+1 < text.size() && string_view("0123456789eE+-.").find(text[i+1]) != string::npos) ++i;
            auto literal = text.substr(start, i-start+1);
            if (literal.size() >= 19 && literal.find_first_of(".eE") == string::npos &&
                !integer<uint64_t>(literal) && !integer<int64_t>(literal)) invalid("Integer out of range.");
            if (!editableField.empty() && literal.find_first_of(".eE")!=literal.npos) {
                auto number=decimal(string(literal));
                if (!number || decimalParts(literal)!=decimalParts(J(*number).dump()))
                    fieldError("unsupported_operation",editableField,"A decimal value would lose precision.");
            }
        }
    }
    vector<std::unordered_set<string>> objects;
    size_t count = 0;
    try {
        return J::parse(text, [&](int depth, J::parse_event_t event, J &item) {
            using Event = J::parse_event_t;
            if (depth > int(depthLimit) || ++count > 2000000) limit();
            if (event == Event::object_start) objects.emplace_back();
            if (event == Event::object_end) objects.pop_back();
            if (event == Event::key && !objects.back().insert(item.get<string>()).second)
                invalid("Duplicate JSON property.");
            return true;
        });
    } catch (const J::exception &) { invalid("Expected one valid UTF-8 JSON value."); }
}

string lower(string s) {
    for (char &c : s) if (c >= 'A' && c <= 'Z') c += 'a'-'A';
    return s;
}

const J &member(const J &obj, const string &key) {
    static const J empty = nullptr;
    auto it = obj.find(key);
    return it == obj.end() ? empty : *it;
}

string str(const J &obj, const string &key, const string &fallback) {
    const auto &v = member(obj,key);
    return v.is_string() ? v.get<string>() : fallback;
}

string scalar(const J &v) {
    if (v.is_string()) return v.get<string>();
    return v.is_number() || v.is_boolean() ? v.dump() : string{};
}

optional<double> decimal(const J &v) {
    if (v.is_number()) return v.get<double>();
    auto s = scalar(v);
    if (s.empty() || s.find_first_not_of("0123456789eE+-.") != string::npos) return {};
    char *end;
    errno = 0;
    double d = strtod(s.c_str(), &end);
    if (errno || !std::isfinite(d) || end != s.data()+s.size()) return {};
    return d;
}

bool oneOf(string_view value, std::initializer_list<string_view> options) {
    return std::find(options.begin(), options.end(), value) != options.end();
}

void warn(J &record, string code, string stage, string field, string source, bool partial) {
    auto &warnings = record["warnings"];
    if (warnings.size() < 256) {
        J w = {{"code",code},{"stage",stage}};
        if (!field.empty()) w["field"] = field;
        if (!source.empty()) w["source"] = source;
        warnings.push_back(std::move(w));
    }
    if (partial) record["status"] = "partial";
}

J envelope(const string &op, const string &path) {
    return {{"schema",schemaId},{"operation",op},{"path",path},{"status","ok"},{"warnings",J::array()}};
}

Row failure(J record, const Error &e) {
    for (auto key : {"data","raw","value","fields"}) record.erase(key);
    record["status"] = "error";
    record["error"] = e.json();
    auto op = str(record, "operation");
    if (op != "read" && op != "get" && op != "capabilities")
        record["committed"] = e.code == "commit_uncertain" ? J(nullptr) : J(false);
    return {std::move(record), e.exit};
}

static bool letter(char c) {
    return (c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') || c == '_';
}

static bool bare(char c) {
    return letter(c) || (c >= '0' && c <= '9') || c == '-';
}

Path pathOf(string_view s) {
    auto bad = [&]() { fieldError("invalid_field", s.size()<=4096 && utf8(s)?string(s):string{}); };
    Path parts;
    for (size_t i = 0; i < s.size();) {
        if (parts.size() == pathLimit) bad();
        if (s[i] == '[') {
            size_t start = ++i;
            if (i < s.size() && s[i] == '"') {
                while (++i < s.size() && s[i] != '"') if (s[i] == '\\') ++i;
                if (i >= s.size()) bad();
                string key;
                try { key = parse(s.substr(start, ++i-start)).get<string>(); }
                catch (const Error &) { bad(); }
                if (key.empty()) bad();
                parts.push_back({key});
            } else {
                while (i < s.size() && s[i] >= '0' && s[i] <= '9') ++i;
                auto value = integer<size_t>(s.substr(start, i-start));
                if (!value || *value == string::npos || (i-start > 1 && s[start] == '0') || parts.empty()) bad();
                parts.push_back({{},*value});
            }
            if (i >= s.size() || s[i++] != ']') bad();
        } else {
            if (!parts.empty() && s[i++] != '.') bad();
            if (i >= s.size() || !letter(s[i])) bad();
            size_t start = i++;
            while (i < s.size() && bare(s[i])) ++i;
            parts.push_back({string(s.substr(start,i-start))});
        }
    }
    if (parts.empty() || parts[0].key == "data" || !utf8(s)) bad();
    return parts;
}

string childKey(const string &parent, const string &key) {
    if (!key.empty() && letter(key[0]) && std::all_of(key.begin(),key.end(),bare))
        return parent.empty() ? key : parent+"."+key;
    return parent+"["+J(key).dump()+"]";
}

string formatPath(const Path &p) {
    string result;
    for (auto &part : p) {
        if (part.indexed()) result += "["+std::to_string(part.index)+"]";
        else result = childKey(result,part.key);
    }
    return result;
}

const J *at(const J &tree, const Path &path) {
    auto p = &tree;
    for (auto &part : path) {
        if (part.indexed()) {
            if (!p->is_array()) fieldError("type_mismatch",formatPath(path));
            if (part.index >= p->size()) return nullptr;
            p = &p->at(part.index);
        } else {
            if (!p->is_object()) fieldError("type_mismatch",formatPath(path));
            auto it = p->find(part.key);
            if (it == p->end()) return nullptr;
            p = &*it;
        }
    }
    return p;
}

const J *lookup(const J &tree, const string &field) { return at(tree,pathOf(field)); }

void put(J &tree, const string &field, const J &value) {
    auto p = &tree;
    for (auto &part : pathOf(field))
        p = part.indexed() ? &p->at(part.index) : &(*p)[part.key];
    *p = value;
}
}
