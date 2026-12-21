#include "waveform.hpp"
#include "audio.hpp"

#include <algorithm>
#include <cmath>
#include <memory>

extern "C" {
#include <libswresample/swresample.h>
}

namespace sneakpeek {

bool Peak::include(const float* first, const float* last) {
    for (; first != last; ++first) {
        if (!std::isfinite(*first)) return false;
        minimum = std::min(minimum, *first);
        maximum = std::max(maximum, *first);
    }
    return true;
}

std::optional<Response> Waveform::read(Preview& preview, double start, double end, const WritePeak& write) {
    AudioReader audio(preview);
    if (auto error = audio.open(start, end)) return error;
    const int rate = audio.rate, channels = audio.channels;

    // Convert to interleaved floats without mixing channels or changing the sample rate.
    SwrContext* context = nullptr;
    if (swr_alloc_set_opts2(&context, &audio.frame()->ch_layout, AV_SAMPLE_FMT_FLT, rate,
                            &audio.frame()->ch_layout, audio.format, rate, 0, nullptr) < 0) {
        return Response::failure(ErrorId::PreviewFailed, "Cannot prepare the audio sample format.");
    }
    auto release = [](SwrContext* value) { swr_free(&value); };
    std::unique_ptr<SwrContext, decltype(release)> converter(context, release);
    if (swr_init(context) < 0) return Response::failure(ErrorId::PreviewFailed, "Cannot convert the audio samples.");

    // Count samples after decoder priming. Every interval starts with the first
    // sample at or after its boundary, independent of the container's time origin.
    const auto boundary = [&](Integer point) {
        const auto sample = std::fma(double(point) / points, (audio.end - start) * rate, start * rate);
        return static_cast<Integer>(std::ceil(std::nextafter(sample, 0.0)));
    };
    const Integer first = boundary(0);
    Integer point = 0;
    Peak peak;
    std::vector<float> samples;
    const auto emit = [&]() {
        peak.minimum = std::max(-1.f, peak.minimum);
        peak.maximum = std::min(1.f, peak.maximum);
        return write(point, peak);
    };
    while (!interrupted) {
        const auto* frame = audio.frame();
        const Integer position = audio.position;
        const Integer next = audio.next_position();
        if (next > first) {
            samples.resize(std::size_t(frame->nb_samples) * channels);
            auto* data = reinterpret_cast<std::uint8_t*>(samples.data());
            const int count = swr_convert(context, &data, frame->nb_samples, frame->extended_data, frame->nb_samples);
            if (count != frame->nb_samples) {
                return Response::failure(ErrorId::PreviewFailed, "Cannot convert the audio samples.");
            }
            while (point < points && !interrupted) {
                Integer begin = boundary(point);
                Integer limit = boundary(point + 1);
                if (begin == limit) {
                    // A sub-sample interval uses the sample playing at its midpoint.
                    begin = std::max(first, limit - 1);
                    limit = begin + 1;
                }
                if (begin >= next) break;
                const auto from = (std::max(position, begin) - position) * channels;
                const auto to = (std::min(next, limit) - position) * channels;
                if (!peak.include(samples.data() + from, samples.data() + to)) {
                    return Response::failure(ErrorId::PreviewFailed, "Invalid audio sample.");
                }
                if (limit > next) break;
                if (auto error = emit()) return error;
                peak = {};
                ++point;
            }
            if (point == points) {
                duration = audio.end - start;
                return std::nullopt;
            }
        }
        if (auto error = audio.advance()) return error;
        if (audio.position == 0) {
            point = 0;
            peak = {};
        }
    }
    return Response::failure(ErrorId::Cancelled, "Preview cancelled.");
}

}
