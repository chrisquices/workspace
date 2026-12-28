#pragma once

#include "hearsay.hpp"
#include <array>
#include <deque>
#include <memory>

namespace hearsay {

class Detector {
public:
    using Frame = std::array<float, 512>;
    enum class Action { none, hold, resume, started, ended };

    Detector(Bytes model, int silenceMs);
    ~Detector();
    void reset();
    void setSilence(int ms) { silenceSamples = int64_t(ms) * 16; }
    Action process(Frame frame);
    bool containsSpeech(std::span<const float> samples);
    void queued(std::span<const float> samples);
    void played();
    void interrupted();
    bool recording() const { return active; }
    size_t sampleCount() const { return discarded + audio.size(); }
    std::vector<float> preview(size_t committed, size_t streamed);
    std::vector<float> takeAudio();

private:
    class Silero;
    std::unique_ptr<Silero> vad;
    std::deque<std::vector<float>> upcoming, recent;
    std::deque<Frame> history;
    std::vector<float> audio;
    size_t discarded = 0;
    Frame previous{};
    int64_t silenceSamples;
    int64_t quiet = 0;
    int voiced = 0, held = 0, tail = 0;
    float noise = 0.0005f;
    bool active = false;
    static float frameLevel(const Frame& frame);
    bool matches(const Frame& frame) const;
};

}  // namespace hearsay
