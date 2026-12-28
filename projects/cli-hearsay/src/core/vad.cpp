#include "vad.hpp"
#include <onnxruntime_cxx_api.h>
#include <algorithm>
#include <cmath>
#include <stdexcept>

namespace hearsay {

class Detector::Silero {
    Ort::Env env{ORT_LOGGING_LEVEL_ERROR, "hearsay"};
    Ort::Session session{nullptr};
    Ort::MemoryInfo memory = Ort::MemoryInfo::CreateCpu(OrtArenaAllocator, OrtMemTypeDefault);
    std::array<float, 576> window{};
    std::array<float, 256> state{};
    int64_t rate = 16000;

public:
    explicit Silero(Bytes model) {
        Ort::SessionOptions opts;
        opts.SetIntraOpNumThreads(1);
        opts.SetInterOpNumThreads(1);
        opts.SetGraphOptimizationLevel(GraphOptimizationLevel::ORT_ENABLE_ALL);
        session = Ort::Session(env, model.data(), model.size(), opts);
        score(Frame{});
        reset();
    }

    void reset() {
        state.fill(0);
        window.fill(0);
    }

    float score(const Frame& frame) {
        std::copy_n(window.end() - 64, 64, window.begin());
        std::copy(frame.begin(), frame.end(), window.begin() + 64);
        static constexpr int64_t shape[]{1, 576}, stateShape[]{2, 1, 128};
        Ort::Value inputs[]{
            Ort::Value::CreateTensor(memory, window.data(), window.size(), shape, 2),
            Ort::Value::CreateTensor(memory, state.data(), state.size(), stateShape, 3),
            Ort::Value::CreateTensor(memory, &rate, 1, nullptr, 0)
        };
        static const char *names[]{"input", "state", "sr"};
        static const char *outputs[]{"output", "stateN"};
        auto result = session.Run(Ort::RunOptions{nullptr}, names, inputs, 3, outputs, 2);
        std::copy_n(result[1].GetTensorData<float>(), state.size(), state.begin());
        return result[0].GetTensorData<float>()[0];
    }
};

Detector::Detector(Bytes model, int silenceMs)
    : vad(std::make_unique<Silero>(model)), silenceSamples(int64_t(silenceMs) * 16) {}
Detector::~Detector() = default;

void Detector::reset() {
    vad->reset();
    upcoming.clear();
    recent.clear();
    history.clear();
    audio.clear();
    discarded = 0;
    previous.fill(0);
    quiet = voiced = held = tail = 0;
    active = false;
    noise = 0.0005f;
}

void Detector::queued(std::span<const float> samples) {
    // The speaker clock runs at 24 kHz. The comparison copy is at 16 kHz.
    auto& part = upcoming.emplace_back();
    part.reserve(samples.size() * 2 / 3);
    for (size_t i = 0; i + 2 < samples.size(); i += 3) {
        part.push_back(samples[i]);
        part.push_back((samples[i + 1] + samples[i + 2]) * 0.5f);
    }
}

void Detector::played() {
    if (upcoming.empty()) return;
    recent.push_back(std::move(upcoming.front()));
    upcoming.pop_front();
    if (recent.size() > 2) recent.pop_front();
    tail = 8;
}

void Detector::interrupted() {
    if (!upcoming.empty()) played();
    upcoming.clear();
    held = voiced = 0;
}

Detector::Action Detector::process(Frame frame) {
    bool playback = !upcoming.empty() || tail > 0;
    if (upcoming.empty() && tail > 0 && --tail == 0) recent.clear();
    if (!active && playback && matches(frame)) {
        previous = frame;
        frame.fill(0);
    } else previous = frame;
    float p = vad->score(frame);
    if (active) {
        audio.insert(audio.end(), frame.begin(), frame.end());
        quiet = p >= 0.36f ? 0 : quiet + int64_t(frame.size());
        if (quiet < silenceSamples) return Action::none;
        active = false;
        quiet = 0;
        vad->reset();
        return Action::ended;
    }

    // Retain the original eight frames of pre-roll in addition to the
    // four 32 ms frames needed to confirm speech.
    constexpr int onset = 4;
    history.push_back(frame);
    if (history.size() > 8 + onset) history.pop_front();
    float level = frameLevel(frame);
    if (!playback && p < 0.2f) noise += 0.04f * (std::min(level, 0.004f) - noise);
    bool guarding = playback && !held;
    bool loud = level >= std::max(guarding ? 0.0035f : 0.001f, noise * 2.5f);
    voiced = loud && p >= (guarding ? 0.85f : 0.62f) ? voiced + 1 : 0;

    // A reversible pause keeps taps and bumps from deleting a whole reply.
    // Confirm continued speech in the quiet after pausing the speakers.
    if (held) {
        ++held;
        if (voiced < onset) {
            if (held < 8) return Action::none;
            held = voiced = 0;
            return Action::resume;
        }
    } else if (voiced < (guarding ? 2 : onset)) {
        return Action::none;
    } else if (guarding) {
        voiced = 0;
        held = 1;
        return Action::hold;
    }
    active = true;
    quiet = voiced = held = 0;
    audio.clear();
    for (auto& part : history) audio.insert(audio.end(), part.begin(), part.end());
    history.clear();
    // Silero's 512-sample frames and Whisper's 160-sample hops don't
    // align. Normalize only a quiet leading edge, preserving consonants
    // and never waiting for additional microphone frames.
    constexpr size_t lead = 16000 / 5;
    auto first = std::find_if(audio.begin(), audio.end(), [](float x) { return std::abs(x) >= .001f; });
    size_t padding = size_t(first - audio.begin());
    if (padding > lead) audio.erase(audio.begin(), first - lead);
    else if (padding >= frame.size()) audio.insert(audio.begin(), lead - padding, 0.f);
    return Action::started;
}

bool Detector::containsSpeech(std::span<const float> samples) {
    while (!samples.empty() && !active) {
        Frame frame{};
        const auto count = std::min(frame.size(), samples.size());
        std::copy_n(samples.begin(), count, frame.begin());
        process(frame);
        samples = samples.subspan(count);
    }
    const bool detected = active;
    reset();
    return detected;
}

std::vector<float> Detector::preview(size_t committed, size_t streamed) {
    // Whisper no longer revises this prefix. Preserve its duration, then copy
    // only the remaining window for the asynchronous transcription pass.
    if (committed) {
        if (committed > audio.size()) throw std::logic_error("Invalid transcription window");
        audio.erase(audio.begin(), audio.begin() + committed);
        discarded += committed;
    }
    // Retain the whole utterance for Whisper if Zipformer misses a command.
    if (streamed > audio.size()) throw std::logic_error("Invalid command stream offset");
    return {audio.begin() + streamed, audio.end()};
}

std::vector<float> Detector::takeAudio() {
    discarded = 0;
    return std::move(audio);
}

}  // namespace hearsay
