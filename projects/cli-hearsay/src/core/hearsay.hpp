#pragma once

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
    bool commands, dictation, speech, diagnostics;
    int silenceMs;
    std::optional<int> commandSilenceMs, timeout;
    std::optional<float> temperature;
    std::string voice, saveAudio;

    explicit Options(const Json& fields, const Options* current = nullptr);
    Json describe() const;
};

using Bytes = std::span<const std::byte>;

struct Assets {
    Bytes index;
    Bytes weights;
    Bytes silero, bge, ranker, vocab, phrases;
    Bytes zipEncoder, zipDecoder, zipJoiner, zipTokens, zipHints;
};

using Run = int (*)(const std::string&, const Assets&, double startedAt, void (*releaseFiles)());

}  // namespace hearsay
