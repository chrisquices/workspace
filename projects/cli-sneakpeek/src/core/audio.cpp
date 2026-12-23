#include "audio.hpp"

#include <algorithm>
#include <cmath>
#include <limits>

extern "C" {
#include <libavformat/avformat.h>
}

namespace sneakpeek {
namespace {

Response beyond_audio(double seconds) {
    return Response::failure(ErrorId::InvalidRange, "--end-time exceeds the audio duration of " +
                             std::to_string(seconds) + " seconds.");
}

double rounded_seconds(double seconds) {
    return std::round(seconds * AV_TIME_BASE) / AV_TIME_BASE;
}

}

Integer AudioReader::sample_at(double seconds) const {
    return static_cast<Integer>(std::ceil(std::nextafter(seconds * rate, 0.0)));
}

std::optional<Response> AudioReader::check_frame(int status) const {
    if (interrupted) return Response::failure(ErrorId::Cancelled, "Preview cancelled.");
    if (media.read_failed()) return Response::failure(ErrorId::UnreadableInput, "Cannot read the audio file.");
    if (status < 0 || frame()->nb_samples <= 0) {
        return Response::failure(ErrorId::PreviewFailed, "Cannot decode the audio samples.");
    }
    if (frame()->sample_rate != rate || frame()->ch_layout.nb_channels != channels || frame()->format != format) {
        return Response::failure(ErrorId::UnsupportedInput, "The audio format changes within the track.");
    }
    return std::nullopt;
}

std::optional<Response> AudioReader::open(double start, double requestedEnd) {
    if (auto error = media.open(preview, AVMEDIA_TYPE_AUDIO)) return error;
    const auto* stream = media.stream;
    end = requestedEnd;
    if (stream->duration > 0 && media.input->duration_estimation_method != AVFMT_DURATION_FROM_BITRATE) {
        const double length = double(stream->duration) * stream->time_base.num / stream->time_base.den;
        if (end > length && end > rounded_seconds(length)) return beyond_audio(length);
        // An endpoint inside the reported duration can still fall in encoder padding.
        verifyEnd = stream->codecpar->initial_padding || stream->codecpar->trailing_padding;
        paddedEnd = verifyEnd && (end == length || end == rounded_seconds(length));
        end = std::min(end, length);
    }

    const int status = media.decode();
    rate = frame()->sample_rate;
    channels = frame()->ch_layout.nb_channels;
    format = static_cast<AVSampleFormat>(frame()->format);
    if (auto error = check_frame(status)) return error;
    if (rate <= 0 || channels <= 0) {
        return Response::failure(ErrorId::UnsupportedInput, "The audio track has no usable sample rate or channels.");
    }
    if (end * rate >= double(std::numeric_limits<Integer>::max())) {
        return Response::failure(ErrorId::InvalidRange, "--end-time exceeds the supported sample range.");
    }
    first = sample_at(start);
    return std::nullopt;
}

std::optional<Response> AudioReader::advance() {
    position = next_position();
    const int status = media.decode();
    if (status != AVERROR_EOF || interrupted || media.read_failed()) return check_frame(status);

    // The decoder discards encoder padding. When the caller used the reported
    // endpoint, replay once so evenly spaced intervals use the playable length.
    const double played = double(position) / rate;
    const bool roundedEnd = end > played && end <= rounded_seconds(played);
    if ((!paddedEnd && !roundedEnd) || position <= first) return beyond_audio(played);
    paddedEnd = false;
    verifyEnd = false;
    end = played;
    position = 0;
    if (auto error = media.open(preview, AVMEDIA_TYPE_AUDIO)) return error;
    return check_frame(media.decode());
}

}
