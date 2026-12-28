#pragma once
#include "desktop.hpp"

namespace hearsay {
// Never delete text already delivered to another app. Emit only the stable
// prefix shared by successive hypotheses, leaving the last word provisional.
struct Dictation {
    bool active=false;
    double quietSince=0;
    Focus focus;
    string previous;
    size_t written=0;
    bool separate=false;

    void begin(Focus target);
    string update(const string& hypothesis, bool final);
    static bool phrase(const string& text, const string& expected);
};
} // namespace hearsay
