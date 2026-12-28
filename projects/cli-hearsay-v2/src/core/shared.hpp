#pragma once
#include <utility>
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
    bool commands, diagnostics;
    int silenceMs;
    explicit Options(const Json& fields, const Options* current = nullptr);
    Json describe() const;
};

using Bytes = std::span<const std::byte>;

struct Assets {
    Bytes silero, bge, vocab, phrases;
    Bytes zipEncoder, zipDecoder, zipJoiner, zipTokens, zipHints;
};

using Run = int (*)(const std::string&, const Assets&, double startedAt, void (*releaseFiles)());

}  // namespace hearsay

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
struct App { string group, bundle, name; vector<string> aliases; };
extern const std::map<string,string> sites;
bool browser(const string& group);
const App* namedApp(const string& name);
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

namespace hearsay {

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
    std::string decode(Stream& stream, std::span<const float> samples, bool final) const;

private:
    std::unique_ptr<const SherpaOnnxOnlineRecognizer, decltype(&SherpaOnnxDestroyOnlineRecognizer)>
        recognizer{nullptr, SherpaOnnxDestroyOnlineRecognizer};
};

} // namespace hearsay

namespace hearsay {
class Detector {
public:
    using Frame = std::array<float, 512>;
    enum class Action { none, started, ended };
    explicit Detector(Bytes model);
    ~Detector();
    void reset();
    Action process(const Frame& frame, int silenceMs);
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
