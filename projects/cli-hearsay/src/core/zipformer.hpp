#pragma once

#include "hearsay.hpp"
#include <sherpa-onnx/c-api.h>
#include <memory>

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
