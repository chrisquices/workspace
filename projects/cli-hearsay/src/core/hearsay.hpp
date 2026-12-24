#pragma once

#include <nlohmann/json.hpp>
#include <cerrno>
#include <cstdlib>
#include <unistd.h>
#include <cstddef>
#include <cstdint>
#include <ctime>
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

inline int languageID(std::string_view code) {
    constexpr struct { std::string_view code; int id; } languages[]{
        {"auto",-1}, {"en",2050}, {"de",2053}, {"es",2054}, {"zh",2055}, {"ja",2058},
        {"fr",2061}, {"ko",2064}, {"ru",2069}, {"it",2070}, {"pt",2071}
    };
    for (auto [name, id] : languages) if (code == name) return id;
    return 0;
}

struct Options {
    std::string language = "en";
    float temperature = 0.75f;
    int silenceMs = 400;
    bool interrupt = true;
    std::string saveAudio;
    std::vector<float> reference;  // Mono 24 kHz, supplied only at launch.
    std::vector<float> reference16;  // Same clip at Whisper's 16 kHz.
};

using Bytes = std::span<const std::byte>;

struct Assets {
    Bytes index;
    Bytes weights;
    Bytes silero;
};

using Run = int (*)(const Options&, const Assets&, double startedAt, void (*releaseFiles)());

}  // namespace hearsay
