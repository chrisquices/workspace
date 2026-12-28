#pragma once
#include "hearsay.hpp"
#include <memory>
#include <optional>

namespace hearsay {

using std::string;
using std::vector;

// A plan contains data only. Matching it never posts events or opens applications.
enum class Kind {
    Shortcut, Menu, OpenApp, QuitApp, OpenSite, Search, Type, Click, Scroll, Stop,
    Pause, Resume, Speed, Reverse, Extend, Repeat, Undo, Restore, Media, Window
};
struct Action {
    Kind kind;
    string id, group, value, target;
    int count = 1;
    double speed = 1, seconds = 0;
    bool continuous = false;
    Json describe() const;
};

struct Definition {
    Action action;
    vector<string> phrases;
};
struct Match {
    std::optional<Action> action;
    string normalized, example;
    Json diagnostics = Json::object();
};

const vector<Definition>& definitions();
string normalize(string text);
string appGroup(const string& bundle);
string appBundle(const string& name);
string browserName(const string& bundle);
extern const std::string_view whisperCommandContext;
extern const std::vector<std::string> zipformerHints;
Json commandCatalog();
std::optional<Action> commandBinding(const string& id, const string& bundle);

class Semantic {
    class Impl;
    std::unique_ptr<Impl> impl;
public:
    explicit Semantic(const Assets& assets);
    ~Semantic();
    void select(Match& match, const string& query, const vector<size_t>& candidates);
    static void buildIndex(Bytes bge, Bytes vocab, const string& destination);
};
Match matchCommand(const string& text, const string& bundle, Semantic& semantic,
                   bool (*installed)(const string&));
}  // namespace hearsay
