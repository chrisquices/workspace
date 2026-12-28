#include "dictation.hpp"
#include <algorithm>
#include <cctype>
#include <sstream>

namespace hearsay {
bool Dictation::phrase(const string& text,const string& expected) {
    string words;
    bool space=false;
    for (unsigned char c:text) {
        if (std::isspace(c) || std::ispunct(c)) { space=true; continue; }
        if (space && !words.empty()) words+=' ';
        words+=char(std::tolower(c));
        space=false;
    }
    return words==expected;
}
void Dictation::begin(Focus target) {
    if (focus!=target) separate=false;
    focus=std::move(target);
    previous.clear();
    written=0;
}

static vector<string> split(const string& text) {
    std::istringstream in(text);
    vector<string> result;
    for (string word;in>>word;) result.push_back(word);
    return result;
}
string Dictation::update(const string& hypothesis,bool final) {
    if (hypothesis.empty() || phrase(hypothesis,"exit dictation")) return {};
    auto current=split(hypothesis);
    size_t stable=current.size();
    if (!final) {
        auto before=split(previous);
        previous=hypothesis;
        stable=0;
        while (stable+1<current.size() && stable+1<before.size() && current[stable]==before[stable]) ++stable;
        // Hold a possible activation phrase until the user finishes it.
        if (stable && phrase(current[0],"exit") && current.size()<=2) return {};
    }
    string result;
    while (written<stable) {
        const auto& word=current[written++];
        if (separate && !std::ispunct(static_cast<unsigned char>(word[0]))) result+=' ';
        result+=word;
        separate=true;
    }
    return result;
}
} // namespace hearsay
