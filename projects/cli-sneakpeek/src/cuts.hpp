#pragma once

#include "commands.hpp"

#include <cmath>
#include <limits>
#include <optional>

namespace sneakpeek {

struct Cuts {
    double start, end;
    Integer count;
    double duration;

    bool fits(double limit) const {
        return std::fma(count, duration, start) <= std::nextafter(limit, std::numeric_limits<double>::infinity());
    }

    std::optional<Response> validate() const {
        if (!fits(end)) {
            return Response::failure(ErrorId::InvalidRange,
                "--cut-count times --cut-duration must fit between --start-time and --end-time.");
        }
        return std::nullopt;
    }

    // Each cut starts at the beginning of an equal part of the selected range.
    double at(Integer cut) const {
        return cut == count ? end : std::fma(cut, (end - start) / count, start);
    }
};

}
