#pragma once

#include "preview.hpp"

#include <functional>

namespace sneakpeek {

struct Peak {
    float minimum = 1, maximum = -1;

    bool include(const float* first, const float* last);
};

struct Waveform {
    Integer points;
    double duration = 0;

    // Correcting a padded or rounded end time restarts output at point zero.
    using WritePeak = std::function<std::optional<Response>(Integer, Peak)>;
    std::optional<Response> read(Preview& preview, double start, double end, const WritePeak& write);
};

}
