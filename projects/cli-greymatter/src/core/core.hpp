#pragma once
#include <nlohmann/json.hpp>
#include <cstdint>
#include <map>
#include <memory>
#include <optional>
#include <span>
#include <string>
#include <string_view>
#include <vector>
#include <stdexcept>

struct whisper_context;

namespace gm {
using std::string;
using std::string_view;
using std::vector;
using Json = nlohmann::json;
using Bytes = std::span<const uint8_t>;
using Floats = vector<float>;
using Tokens = vector<int64_t>;

class Resource {
public:
    Bytes bytes;
    explicit Resource(string_view name);
    ~Resource();
    Resource(const Resource&) = delete;
    Resource& operator=(const Resource&) = delete;
};

enum class Space { Visual, Text, Sound };
enum class Encoder { VisualQuery, Picture, Language, SoundQuery, Audio, Detector, VitPose, DWPose };

struct Options {
    int accuracy;
    bool ocr, visual, speech, sound, body;
    static constexpr const char* levels[] = {"low", "medium", "high", "max"};
};

struct Invalid : std::runtime_error { using std::runtime_error::runtime_error; };
struct OutputError : std::runtime_error { using std::runtime_error::runtime_error; };
void emitError(Json error);
void emit(Json record);
Tokens tokenize(string_view text, Space space, bool passage = false);
vector<Tokens> chunks(string_view text);

class Network {
    struct State;
    std::map<Encoder, std::unique_ptr<State>> states;
    bool allowGPU=true;
    State& load(Encoder kind);
public:
    bool warm = false;
    std::shared_ptr<whisper_context> speech;
    Network();
    ~Network();
    void release();
    Floats words(Space space, Tokens ids);
    Floats picture(Floats& pixels);
    Floats sound(Floats& features);
    Floats detect(Floats& pixels);
    Floats poseHeat(Floats& pixels);
    std::pair<Floats,Floats> poseRefinement(Floats& pixels);
};

}
