#pragma once
#include <utility>
#include <dispatch/dispatch.h>
#include <array>
#include <deque>
#include <functional>
#include <memory>
#include <map>
#include <sherpa-onnx/c-api.h>

#include <nlohmann/json.hpp>
#include <cerrno>
#include <cstdlib>
#include <unistd.h>
#include <cstddef>
#include <cstdint>
#include <ctime>
#include <optional>
#include <span>
#include <string>
#include <stdexcept>
#include <string_view>
#include <vector>

namespace hearsay {

inline void writeResponse(nlohmann::json result, nlohmann::json error = nullptr) {
    nlohmann::json response{{"result", std::move(result)}, {"error", std::move(error)}};
    auto data = response.dump(-1, ' ', false, nlohmann::json::error_handler_t::replace);
    data.push_back('\n');
    const int destination = STDOUT_FILENO;
    size_t offset = 0;
    while (offset < data.size()) {
        auto n = write(destination, data.data() + offset, data.size() - offset);
        if (n < 0 && errno == EINTR) continue;
        if (n <= 0) exit(1);
        offset += n;
    }
}

inline double now() { return clock_gettime_nsec_np(CLOCK_UPTIME_RAW) / 1e9; }

using Json = nlohmann::json;

struct Options {
    bool commands, dictation, diagnostics, verifySpeaker;
    std::string speakerReference;
    std::optional<double> similarityThreshold;
    int micSilenceMs;
    std::optional<int> commandSilenceMs, dictationTimeout;
    explicit Options(const Json& fields, const Options* current = nullptr);
    Json describe() const;
};

using Bytes = std::span<const std::byte>;

struct Assets {
    Bytes silero, bge, vocab, phrases, classifier;
    Bytes zipEncoder, zipDecoder, zipJoiner, zipTokens, zipHints, speaker;
    Bytes fullstop, fullstopVocab, itnTagger, itnVerbalizer;
};

using Run = int (*)(const std::string&, const Assets&, double startedAt, void (*releaseFiles)());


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
    bool semantic=true;
    vector<string> exactOnly;
};
struct CommandFailure : std::runtime_error {
    string reason;
    CommandFailure(string code,const string& message) : std::runtime_error(message),reason(std::move(code)) {}
};
inline Json failureDetails(const std::exception& e) {
    auto failure=dynamic_cast<const CommandFailure*>(&e);
    return {{"reason",failure?failure->reason:"execution-error"},{"message",e.what()}};
}
struct Match {
    std::optional<Action> action;
    string normalized, example;
    bool exact=false;
    Json failure;
    Json diagnostics;
};

const vector<Definition>& definitions();
string normalize(string text);
string appGroup(const string& bundle);
string appBundle(const string& name);
string browserName(const string& bundle);
struct App { string group, bundle, name; vector<string> aliases; };
extern const vector<App> apps;
extern const std::map<string,string> sites;
bool browser(const string& group);
const App* namedApp(const string& name);
extern const std::map<string,vector<string>> zipformerHints;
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
                   bool (*installed)(const string&), bool diagnostics);

struct Focus {
    int pid = 0;
    string bundle;
    bool operator==(const Focus&) const = default;
};
Focus frontmost();

bool appInstalled(const string& name);
void requireAccessibility();

using Verification = std::function<bool()>;
struct TextTarget {
    Focus focus;
    id field=nullptr;
    static TextTarget current(const Focus&);
    bool sameField(const TextTarget&) const;
    void insert(const string&) const;
    Verification type(const string&) const;
    void pressReturn() const;
};

class NumberFormatter {
    class Impl;
    std::unique_ptr<Impl> impl;
public:
    explicit NumberFormatter(const Assets&);
    ~NumberFormatter();
    string normalize(const string& text) const;
    static bool startsNumber(const string& word);
};

class FullStop {
    class Impl;
    std::unique_ptr<Impl> impl;
public:
    explicit FullStop(const Assets&);
    ~FullStop();
    string format(const string& text) const;
};

// Main queue only. The input stream and decoder stay alive across mode switches.
class Dictation {
    dispatch_source_t timer;
    TextTarget target;
    TextTarget destination;
    vector<string> previous;
    size_t written=0;
    bool separate=false;
    double quietSince=0;
public:
    Dictation(int seconds,std::function<void()> expire);
    ~Dictation();
    const string& application() const { return target.focus.bundle; }
    bool submitPending=false;
    bool speaking() const { return !quietSince; }
    const TextTarget& submissionTarget() const { return destination; }
    void begin();
    void silence(int seconds);
    void retime(int seconds);
    string update(const string& text,bool final,Verification& check);
    static bool phrase(const string& text,const string& expected);
};

// One controller per session, confined to the main dispatch queue.
class Desktop {
    struct State;
    std::unique_ptr<State> state;
public:
    Desktop(const Options& options, std::function<void(Json)> report);
    ~Desktop();
    void execute(Action action, Focus focus, int64_t turn);
    void cancel();
    Json status() const;
};

// Only the inference queue touches the decoder. Each utterance has its
// own beam, even if the next one begins while a final result is pending.
class Zipformer {
public:
    static constexpr auto method = "modified_beam_search";
    static constexpr int paths = 4;
    // This checkpoint reads 39 feature frames, advancing 32 at a time.
    static constexpr size_t firstChunk = 40 * 160;
    static constexpr size_t stride = 32 * 160;

    struct Stream {
        std::unique_ptr<const SherpaOnnxOnlineStream, decltype(&SherpaOnnxDestroyOnlineStream)>
            handle{nullptr, SherpaOnnxDestroyOnlineStream};
        size_t samples = 0;
        double seconds = 0;
    };

    explicit Zipformer(const Assets& assets);
    Stream start(const string& group) const;
    std::string decode(Stream& stream, std::span<const float> samples, bool final, int silenceMs) const;

private:
    std::map<string,string> hints;
    std::unique_ptr<const SherpaOnnxOnlineRecognizer, decltype(&SherpaOnnxDestroyOnlineRecognizer)>
        recognizer{nullptr, SherpaOnnxDestroyOnlineRecognizer};
};

class Detector {
public:
    using Frame = std::array<float, 512>;
    enum class Action { none, started, ended };
    explicit Detector(Bytes model);
    ~Detector();
    void reset();
    Action process(const Frame& frame, int silenceMs);
    bool speechFrame() const { return active && quiet==0; }
    bool recording() const { return active; }
    size_t buffered() const { return audio.size(); }
    vector<float> takeAudio() { return std::exchange(audio, {}); }

private:
    class Silero;
    std::unique_ptr<Silero> vad;
    std::deque<Frame> history;
    vector<float> audio;
    int64_t quiet = 0;
    int voiced = 0;
    float noise = 0.0005f;
    bool active = false;
    static float frameLevel(const Frame& frame);
};

class AudioIO {
    struct Capture;
    std::unique_ptr<Capture> capture;
public:
    AudioIO();
    ~AudioIO();
    std::function<void(Detector::Frame)> frame;
    std::function<void(const string&)> failed;
    void open();
    void close();
    bool echoCancellation() const;
};
} // namespace hearsay
