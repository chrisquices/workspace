#pragma once
#include "commands.hpp"
#include <functional>

namespace hearsay {

struct Focus {
    int pid = 0;
    string bundle;
    bool operator==(const Focus&) const = default;
};
Focus frontmost();
bool appInstalled(const string& name);
void requireAccessibility();
void insertText(const string& text, const Focus& expected);

// One controller per session, confined to the main dispatch queue.
class Desktop {
    struct State;
    std::unique_ptr<State> state;
public:
    explicit Desktop(std::function<void(Json)> report);
    ~Desktop();
    void execute(Action action, Focus focus, int64_t turn);
    void cancel();
    Json status() const;
};
} // namespace hearsay
