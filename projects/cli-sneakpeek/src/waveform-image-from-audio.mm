#include "media-decoder.hpp"

#include <algorithm>
#include <array>
#include <charconv>
#include <cmath>
#include <limits>

extern "C" {
#include <libavformat/avformat.h>
#include <libswresample/swresample.h>
}

namespace sneakpeek {
namespace {

struct Peak {
    float minimum = 1, maximum = -1;

    bool include(const float* first, const float* last) {
        for (; first != last; ++first) {
            if (!std::isfinite(*first)) return false;
            minimum = std::min(minimum, *first);
            maximum = std::max(maximum, *first);
        }
        return true;
    }
};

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

std::optional<Response> waveform(StaticPreview& preview, double start, double end, std::vector<Peak>& peaks) {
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
    const auto boundary = [&](std::size_t column) {
        const auto sample = std::fma(double(column) / peaks.size(), (end - start) * rate, start * rate);
        return static_cast<Integer>(std::ceil(std::nextafter(sample, 0.0)));
    };
    const Integer first = boundary(0);
    Integer position = 0;
    std::size_t column = 0;
    std::vector<float> samples;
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
            while (column < peaks.size()) {
                Integer begin = boundary(column);
                Integer limit = boundary(column + 1);
                if (begin == limit) {
                    // A sub-sample interval uses the sample playing at its midpoint.
                    begin = std::max(first, limit - 1);
                    limit = begin + 1;
                }
                if (begin >= next) break;
                const auto from = (std::max(position, begin) - position) * channels;
                const auto to = (std::min(next, limit) - position) * channels;
                if (!peaks[column].include(samples.data() + from, samples.data() + to)) {
                    return Response::failure(ErrorId::PreviewFailed, "Invalid audio sample.");
                }
                if (limit > next) break;
                ++column;
            }
            if (column == peaks.size()) return std::nullopt;
        }
        position = next;
        const int status = audio.decode();
        if (status >= 0) continue;
        if (status != AVERROR_EOF || interrupted || audio.read_failed()) return decode_failure(audio);

        const double played = double(position) / rate;
        if (end <= rounded_seconds(played) && peaks.back().minimum <= peaks.back().maximum) return std::nullopt;
        if (!paddedEnd || position <= first) return beyond_audio(played);

        // Some gapless tracks report the padded container duration. Only when
        // the caller selected that endpoint, re-bin once over the playable samples.
        paddedEnd = false;
        end = played;
        position = 0;
        column = 0;
        peaks.assign(peaks.size(), {});
        if (auto error = audio.open(preview, AVMEDIA_TYPE_AUDIO)) return error;
        if (audio.decode() < 0) return decode_failure(audio);
    }
    return Response::failure(ErrorId::Cancelled, "Preview cancelled.");
}

using Color = std::array<std::uint8_t, 4>;

Color color(Text hex) {
    Color result{0, 0, 0, 255};
    for (std::size_t i = 1; i < hex.size(); i += 2) {
        std::from_chars(hex.data() + i, hex.data() + i + 2, result[i / 2], 16);
    }
    return result;
}

}

Response SneakPeek::run_waveform_image_from_audio(
    arg_input<Text> input, arg_output<Text> output, arg_overwrite_output<bool> overwrite, arg_type<Text> type,
    arg_width<Integer> width, arg_height<Integer> height, arg_quality<Integer> quality,
    arg_start_time<double> start, arg_end_time<double> end, arg_waveform_color<Text> foreground,
    arg_background_color<Text> background) {
    StaticPreview preview{input, output, overwrite, type, width, height, {}, quality};
    if (auto error = preview.prepare()) return *error;
    std::vector<Peak> peaks(width.value);
    if (auto error = waveform(preview, start.value, end.value, peaks)) return *error;

    const Layout bounds{static_cast<int>(width.value), static_cast<int>(height.value), {}, 0};
    const auto stroke = color(foreground.value);
    std::vector<Color> pixels(width.value * height.value, color(background.value));
    const auto row = [&](float amplitude) {
        return std::lround((1.0 - std::clamp(amplitude, -1.f, 1.f)) * (bounds.height - 1) / 2);
    };
    for (int x = 0; x < bounds.width && !interrupted; ++x) {
        const auto bottom = row(peaks[x].minimum);
        for (auto y = row(peaks[x].maximum); y <= bottom; ++y) pixels[y * bounds.width + x] = stroke;
    }

    WebPImage image;
    if (auto error = preview.encode_rgba(pixels.front().data(), bounds, bounds.width * 4, image)) return *error;
    return preview.save_webp(image);
}

}
