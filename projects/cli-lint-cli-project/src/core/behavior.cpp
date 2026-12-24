#include "project.hpp"
namespace cli {
const Output &Project::call(string arg) {
    if (!outputs.contains(arg))
        outputs.emplace(arg, launch(arg));
    return outputs.at(arg);
}
Json response(const string &text) {
    vector<Names> seen;
    auto check = [&](int, Json::parse_event_t event, Json &token) {
        if (event == Json::parse_event_t::object_start)
            seen.emplace_back();
        if (event == Json::parse_event_t::key && !seen.back().insert(token.get<string>()).second)
            throw Invalid("Duplicate JSON key in the response.");
        if (event == Json::parse_event_t::object_end)
            seen.pop_back();
        return true;
    };
    auto body = Json::parse(text, check, false);
    if (!body.is_object())
        throw Invalid("Expected one JSON object on standard output.");
    return body;
}
bool errorResponse(const string &text, const string &id) {
    const auto body = response(text);
    if (body.size() != 2 || !body.contains("result") || !body.at("result").is_null() ||
        !body.contains("error") || !body.at("error").is_object())
        return false;
    const auto &error = body.at("error");
    return error.contains("id") && error.at("id") == id && error.contains("message") &&
           error.at("message").is_string() && !trim(error.at("message").get<string>()).empty();
}
string missingValueFlag(Project &project) {
    const auto &first = project.doc().data.at("options").at(0);
    auto name = first.at("name").get<string>();
    if (!contains(name, "^[a-z][a-z0-9]*(-[a-z0-9]+)*$") || name == "help" || name == "describe")
        throw Invalid("Expected a value-taking option at the start of the contract.");
    return "--" + name;
}
void Project::standalone(const string &arg) {
    auto &original = call(arg);
    if (original.status || trim(original.out).empty())
        throw Invalid(arg + " must succeed and return output before comparing the standalone copy.");
    auto isolated = launch(arg, true);
    if (isolated.status || trim(isolated.out).empty())
        throw Invalid(arg + " must work with only the executable present.");
    bool equal = arg == "--describe"
                     ? nlohmann::json(response(isolated.out)) == nlohmann::json(response(original.out))
                     : original.out == isolated.out;
    if (!equal)
        fail(arg + " output changed when run outside the project.");
}
const Strings &Project::section(const string &label) {
    if (auto it = helpSections.find(label); it != helpSections.end())
        return it->second;
    Strings entries;
    bool found = false;
    size_t indent = 0;
    for (auto &line : lines(call().out)) {
        string text = trim(line);
        if (text.empty())
            continue;
        size_t margin = line.find_first_not_of(" \t");
        if (!found) {
            auto colon = text.find(':');
            string title = trim(text.substr(0, colon));
            if (strcasecmp(title.c_str(), label.c_str()))
                continue;
            found = true;
            indent = margin;
            if (colon != string::npos && !trim(text.substr(colon + 1)).empty())
                entries.push_back(trim(text.substr(colon + 1)));
        } else {
            if (margin <= indent &&
                contains(text, R"(^(?:[A-Za-z][\w -]*:|[A-Z][\w -]*$|(?i:usage|options|examples)$))"))
                break;
            entries.push_back(text);
        }
    }
    if (entries.empty())
        throw Invalid("--help must include a nonempty " + label + " section.");
    return helpSections.emplace(label, move(entries)).first->second;
}
Strings flags(const string &row) {
    Strings out;
    auto tail = row;
    while (true) {
        auto m = matches(tail, R"(^--?[a-zA-Z0-9][\w.-]*)", true);
        if (m.empty())
            break;
        string name = m.front().groups.front();
        out.push_back(name);
        tail.erase(0, name.size());
        auto sep = matches(tail, R"(^(?:(?:\s+(?:<[^>]+>|[A-Z][A-Z0-9_-]*))?\s*[,|/:]\s*|\s+))", true);
        if (sep.empty())
            break;
        tail.erase(0, sep.front().groups.front().size());
    }
    return out;
}
bool invocation(const string &entry, const string &executable) {
    auto text = trim(entry);
    if (text.starts_with("$ "))
        text.erase(0, 2);
    return Path(text.substr(0, text.find_first_of(" \t"))).filename() == executable;
}
static Strings splitCommand(const string &command) {
    Strings out;
    string word;
    char quote = 0;
    bool escaped = false, active = false;
    for (char ch : command) {
        if (escaped) {
            word += ch;
            escaped = false;
            continue;
        }
        if (ch == '\\' && quote != '\'') {
            escaped = true;
            active = true;
            continue;
        }
        if (quote) {
            if (ch == quote)
                quote = 0;
            else
                word += ch;
            continue;
        }
        if (ch == '"' || ch == '\'') {
            quote = ch;
            active = true;
        } else if (isspace((unsigned char)ch)) {
            if (active)
                out.push_back(word);
            word.clear();
            active = false;
        } else {
            word += ch;
            active = true;
        }
    }
    if (quote || escaped)
        throw Invalid("Unterminated quote or escape.");
    if (active)
        out.push_back(word);
    return out;
}
void Project::examples(bool markdown) {
    Strings rows = markdown ? lines(read(root / "README.md")) : section("Examples");
    set<Strings> shown;
    auto path = markdown ? "README.md" : target;
    for (size_t i = 0; i < rows.size(); ++i) {
        int start = i + 1;
        string text = rows[i];
        while (text.ends_with('\\') && i + 1 < rows.size()) {
            text.pop_back();
            text += " " + rows[++i];
        }
        Strings entries{trim(text)};
        if (markdown)
            for (auto &match : matches(text, R"(\x60([^\x60]+)\x60)"))
                entries.push_back(match.groups[1]);
        for (auto entry : entries) {
            if (!invocation(entry, executable))
                continue;
            if (markdown && entry.find_first_of(" \t") == string::npos)
                continue;
            if (entry.starts_with("$ "))
                entry.erase(0, 2);
            try {
                auto words = splitCommand(entry);
                if (words.empty())
                    continue;
                words.erase(words.begin());
                validateExample(doc().data, words);
                if (!markdown)
                    shown.insert(words);
            } catch (const Json::exception &) {
                fail("Cannot check this example against malformed contract options.", path, start,
                     "Correct the contract schema violations and rerun.");
            } catch (const Invalid &error) {
                fail(error.what(), path, start);
            }
        }
    }
    if (!markdown && doc().data.contains("examples")) {
        for (const auto &sample : doc().data.at("examples")) {
            if (sample.at("command") != "run")
                continue;
            Strings expected;
            for (const auto &[name, value] : sample.at("arguments").items()) {
                expected.push_back("--" + name);
                expected.push_back(value.is_string() ? value.get<string>() : value.dump());
            }
            if (!shown.contains(expected))
                fail("Missing contract example in --help: " + sample.at("title").get<string>());
        }
    }
}
static bool literal(string value) {
    value = trim(value);
    return !value.empty() &&
           !contains(value, R"re(^(?:\$(?:\w+|\{.*\}|\(.*\))|\{.*\}|<[^>]+>|%\w+%|%[sd]|\*+)$)re");
}
static string decoded(string value) {
    string out;
    for (size_t i = 0; i < value.size(); ++i) {
        if (value[i] == '%' && i + 2 < value.size() && isxdigit((unsigned char)value[i + 1]) &&
            isxdigit((unsigned char)value[i + 2])) {
            out += char(stoi(value.substr(i + 1, 2), nullptr, 16));
            i += 2;
        } else
            out += value[i];
    }
    return out;
}
void Project::credentials(const Strings &patterns, bool urls) {
    source([&](auto &f, auto &text) {
        set<int> locations;
        for (size_t i = 0; i < (urls ? 1 : patterns.size()); ++i) {
            if (!urls && i == 2 && !contains(f.path, R"(\.(sh|bash|zsh|env)$)"))
                continue;
            for (auto &m : matches(text, patterns[i])) {
                bool bad = false;
                if (urls) {
                    auto &authority = m.groups[2];
                    auto at = authority.rfind('@');
                    if (at != string::npos) {
                        auto user = authority.substr(0, at);
                        auto colon = user.find(':');
                        if (colon != string::npos)
                            bad = literal(decoded(user.substr(colon + 1)));
                        else if (contains(m.groups[1], "(?i)^(https?|git[+]https)$"))
                            bad = literal(decoded(user));
                    }
                    for (auto &param : matches(m.groups[3], patterns[1]))
                        bad |= literal(decoded(param.groups[1]));
                } else
                    bad = literal(m.groups[1]);
                if (bad)
                    locations.insert(lineAt(f, m.offset));
            }
        }
        for (int line : locations)
            fail(rule->description, f.path, line,
                 urls ? "Remove credentials from URLs and supply authentication separately."
                      : "Read credentials from a secret store or environment variable.");
    });
}
}
