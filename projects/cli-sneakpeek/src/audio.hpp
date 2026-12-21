#pragma once

#include "media-decoder.hpp"

extern "C" {
#include <libavutil/frame.h>
}

namespace sneakpeek {

class AudioReader {
public:
    explicit AudioReader(Preview& preview) : preview(preview) {}

    std::optional<Response> open(double start, double end);
    // A corrected end time restarts the reader at position zero.
    std::optional<Response> advance();
    const AVFrame* frame() const { return media.frame; }
    Integer next_position() const { return av_sat_add64(position, frame()->nb_samples); }
    Integer sample_at(double seconds) const;
    bool needs_end_check() const { return verifyEnd; }

    Integer position = 0;
    double end = 0;
    int rate = 0, channels = 0;
    AVSampleFormat format = AV_SAMPLE_FMT_NONE;

private:
    Preview& preview;
    MediaDecoder media;
    Integer first = 0;
    bool verifyEnd = true, paddedEnd = false;

    std::optional<Response> check_frame(int status) const;
};

}
