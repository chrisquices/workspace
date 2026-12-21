#include "waveform.hpp"
#include "media-decoder.hpp"

#include <algorithm>
#include <cmath>
#include <limits>
#include <memory>

extern "C" {
#include <libavformat/avformat.h>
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

namespace {

Response beyond_audio(double seconds) {
    return Response::failure(ErrorId::InvalidRange, "--end-time exceeds the audio duration of " +
                             std::to_string(seconds) + " seconds.");
}

double rounded_seconds(double seconds) {
    return std::round(seconds * AV_TIME_BASE) / AV_TIME_BASE;
}

Response decode_failure(const MediaDecoder& audio) {
    if (interrupted) return Response::failure(ErrorId::Cancelled, "Preview cancelled.");
    if (audio.read_failed()) return Response::failure(ErrorId::UnreadableInput, "Cannot read the audio file.");
    return Response::failure(ErrorId::PreviewFailed, "Cannot decode the audio samples.");
}

}

std::optional<Response> Waveform::read(Preview& preview, double start, double end, const WritePeak& write) {
    MediaDecoder audio;
    if (auto error = audio.open(preview, AVMEDIA_TYPE_AUDIO)) return error;
    const auto* stream = audio.stream;
    bool paddedEnd = false;
    if (stream->duration > 0 && audio.input->duration_estimation_method != AVFMT_DURATION_FROM_BITRATE) {
        const double length = double(stream->duration) * stream->time_base.num / stream->time_base.den;
        if (end > length && end > rounded_seconds(length)) return beyond_audio(length);
        paddedEnd = (end == length || end == rounded_seconds(length)) &&
                    (stream->codecpar->initial_padding || stream->codecpar->trailing_padding);
        end = std::min(end, length);
    }

    if (audio.decode() < 0) return decode_failure(audio);
    const int rate = audio.frame->sample_rate;
    const int channels = audio.frame->ch_layout.nb_channels;
    const auto format = static_cast<AVSampleFormat>(audio.frame->format);
    if (rate <= 0 || channels <= 0) {
        return Response::failure(ErrorId::UnsupportedInput, "The audio track has no usable sample rate or channels.");
    }
    if (end * rate >= double(std::numeric_limits<Integer>::max())) {
        return Response::failure(ErrorId::InvalidRange, "--end-time exceeds the supported sample range.");
    }

    // Convert to interleaved floats without mixing channels or changing the sample rate.
    SwrContext* context = nullptr;
    if (swr_alloc_set_opts2(&context, &audio.frame->ch_layout, AV_SAMPLE_FMT_FLT, rate,
                            &audio.frame->ch_layout, format, rate, 0, nullptr) < 0) {
        return Response::failure(ErrorId::PreviewFailed, "Cannot prepare the audio sample format.");
    }
    auto release = [](SwrContext* value) { swr_free(&value); };
    std::unique_ptr<SwrContext, decltype(release)> converter(context, release);
    if (swr_init(context) < 0) return Response::failure(ErrorId::PreviewFailed, "Cannot convert the audio samples.");

    // Count samples after decoder priming. Every interval starts with the first
    // sample at or after its boundary, independent of the container's time origin.
    const auto boundary = [&](Integer point) {
        const auto sample = std::fma(double(point) / points, (end - start) * rate, start * rate);
        return static_cast<Integer>(std::ceil(std::nextafter(sample, 0.0)));
    };
    const Integer first = boundary(0);
    Integer position = 0;
    Integer point = 0;
    Peak peak;
    std::vector<float> samples;
    const auto emit = [&]() {
        peak.minimum = std::max(-1.f, peak.minimum);
        peak.maximum = std::min(1.f, peak.maximum);
        return write(point, peak);
    };
    while (!interrupted) {
        const auto* frame = audio.frame;
        if (frame->nb_samples <= 0 || audio.read_failed()) return decode_failure(audio);
        if (frame->sample_rate != rate || frame->ch_layout.nb_channels != channels || frame->format != format) {
            return Response::failure(ErrorId::UnsupportedInput, "The audio format changes within the track.");
        }
        const Integer next = av_sat_add64(position, frame->nb_samples);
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
                duration = end - start;
                return std::nullopt;
            }
        }
        position = next;
        const int status = audio.decode();
        if (status >= 0) continue;
        if (status != AVERROR_EOF || interrupted || audio.read_failed()) return decode_failure(audio);

        const double played = double(position) / rate;
        const bool roundedEnd = end > played && end <= rounded_seconds(played);
        if (roundedEnd && point + 1 == points && peak.minimum <= peak.maximum) {
            duration = played - start;
            return emit();
        }
        if ((!paddedEnd && !roundedEnd) || position <= first) return beyond_audio(played);

        // Encoder padding or a rounded endpoint can leave trailing intervals
        // without a sample. Recompute them over the exact playable duration.
        paddedEnd = false;
        end = played;
        position = 0;
        point = 0;
        peak = {};
        if (auto error = audio.open(preview, AVMEDIA_TYPE_AUDIO)) return error;
        if (audio.decode() < 0) return decode_failure(audio);
    }
    return Response::failure(ErrorId::Cancelled, "Preview cancelled.");
}

}
