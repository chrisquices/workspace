#include "video.hpp"

#include <algorithm>
#include <cmath>
#include <cstring>
#include <limits>

extern "C" {
#include <libavcodec/avcodec.h>
#include <libavformat/avformat.h>
#include <libswscale/swscale.h>
}

namespace sneakpeek {
namespace {

template<auto release, class T>
auto managed(T* value) {
    if (!value) throw std::bad_alloc();
    auto dispose = [](T* object) { release(&object); };
    return std::unique_ptr<T, decltype(dispose)>(value, dispose);
}

CGAffineTransform orientation(const AVFrame* frame, const AVCodecParameters* params) {
    const auto* side = av_frame_get_side_data(frame, AV_FRAME_DATA_DISPLAYMATRIX);
    const auto* track = av_packet_side_data_get(params->coded_side_data, params->nb_coded_side_data,
                                                AV_PKT_DATA_DISPLAYMATRIX);
    std::int32_t matrix[9];
    if ((!side && !track) || (side ? side->size : track->size) < sizeof(matrix)) return CGAffineTransformIdentity;
    std::memcpy(matrix, side ? side->data : track->data, sizeof(matrix));
    // Phone cameras store quarter turns and reflections in top-left coordinates.
    const auto sign = [](int n) { return n < 0 ? -1 : 1; };
    if (std::abs(double(matrix[1])) > std::abs(double(matrix[0]))) {
        return CGAffineTransformMake(0, -sign(matrix[1]), -sign(matrix[3]), 0, 0, 0);
    }
    return CGAffineTransformMake(sign(matrix[0]), 0, 0, sign(matrix[4]), 0, 0);
}

CGSize display_size(const MediaDecoder& media, AVFrame* frame, CGAffineTransform transform) {
    const auto ratio = av_guess_sample_aspect_ratio(media.input, media.stream, frame);
    const auto aspect = ratio.num > 0 && ratio.den > 0 ? av_q2d(ratio) : 1.0;
    double width = std::max(1.0, std::round(frame->width * std::min(1.0, aspect)));
    double height = std::max(1.0, std::round(frame->height / std::max(1.0, aspect)));
    if (transform.a == 0) std::swap(width, height);
    return CGSizeMake(width, height);
}

double time_in_seconds(std::int64_t ticks, AVRational base) {
    return static_cast<double>(ticks) * base.num / base.den;
}

// Cut positions and decoded timestamps reach the same instant through different
// floating-point operations. Ignore only their accumulated rounding error.
bool before(double time, double boundary) {
    constexpr auto tolerance = 4 * std::numeric_limits<double>::epsilon();
    return boundary - time > tolerance * std::max(std::abs(time), std::abs(boundary));
}

}

VideoReader::~VideoReader() {
    sws_free_context(&scaler);
    av_frame_free(&current);
}

std::optional<Response> VideoReader::open() {
    if (auto error = media.open(preview, AVMEDIA_TYPE_VIDEO)) return error;
    if (current) av_frame_unref(current);
    else current = av_frame_alloc();
    if (!scaler) scaler = sws_alloc_context();
    if (!current || !scaler) throw std::bad_alloc();
    const auto rate = av_guess_frame_rate(media.input, media.stream, nullptr);
    period = rate.num > 0 && rate.den > 0 ? 1.0 / av_q2d(rate) : 0;
    origin = media.stream->start_time;
    frameIndex = -1;
    decodedEnd = 0;
    sought = false;
    return std::nullopt;
}

std::optional<double> VideoReader::duration() const {
    if (media.stream->duration > 0) return time_in_seconds(media.stream->duration, media.stream->time_base);
    if (media.input->duration > 0) return double(media.input->duration) / AV_TIME_BASE;
    return std::nullopt;
}

void VideoReader::begin_cut(double start, double end) {
    jump = before(cutEnd, start);
    cutStart = start;
    cutEnd = end;
    av_frame_unref(current);
}

int VideoReader::seek(double seconds) {
    const auto base = media.stream->time_base;
    const auto ticks = seconds * base.den / base.num;
    if (ticks >= double(std::numeric_limits<std::int64_t>::max())) return AVERROR_EOF;
    const auto target = av_sat_add64(origin, static_cast<std::int64_t>(ticks));
    if (int status = media.seek(target); status < 0) return status;
    av_frame_unref(current);
    decodedEnd = 0;
    sought = true;
    return 0;
}

int VideoReader::decode_next() {
    if (int status = media.decode(); status < 0) return status;
    const auto stamp = media.frame->best_effort_timestamp;
    nextStart = decodedEnd;
    if (stamp != AV_NOPTS_VALUE) {
        if (origin == AV_NOPTS_VALUE) origin = stamp;
        nextStart = time_in_seconds(av_sat_sub64(stamp, origin), media.stream->time_base);
    } else if (sought || (current->data[0] && decodedEnd == 0)) {
        return AVERROR_INVALIDDATA;
    }
    decodedEnd = nextStart + (media.frame->duration > 0 ? time_in_seconds(media.frame->duration, media.stream->time_base) : period);
    return 0;
}

// Retain the frame visible at the sample time, including between timestamps.
// At a cut boundary skip pre-roll frames even when the cut starts between frames.
int VideoReader::select_frame(double seconds) {
    while (!interrupted) {
        if (!media.frame->data[0]) {
            const bool firstAfterSeek = sought && !current->data[0] && decodedEnd == 0;
            const int status = decode_next();
            if (status == AVERROR_EOF) {
                if (!current->data[0]) return AVERROR_INVALIDDATA;
                return seconds < decodedEnd ? 0 : AVERROR_EOF;
            }
            if (status < 0) return status;
            if (firstAfterSeek && before(seconds, nextStart)) return AVERROR_INVALIDDATA;
        }
        if (cutEnd > 0 && before(nextStart, cutStart)) {
            av_frame_unref(media.frame);
            continue;
        }
        if (before(seconds, nextStart)) {
            if (current->data[0]) return 0;
            if (cutEnd == 0 || !before(nextStart, cutEnd)) return AVERROR_INVALIDDATA;
        }
        av_frame_unref(current);
        av_frame_move_ref(current, media.frame);
        changed = true;
        if (!before(nextStart, seconds)) return 0;
    }
    return AVERROR_EXIT;
}

std::optional<Response> VideoReader::capture(double seconds) {
    if (const auto length = duration(); length && seconds >= *length) {
        return Response::failure(ErrorId::InvalidRange, cutEnd > 0
            ? "The requested cut extends beyond the video."
            : "--timestamp must be earlier than the end of the video.");
    }
    if (auto error = read_at(seconds)) return error;
    if (!changed) return std::nullopt;
    return render();
}

std::optional<Response> VideoReader::read_at(double seconds) {
    changed = false;
    const bool trySeek = jump && !linear && seconds > 0 && media.stream->start_time != AV_NOPTS_VALUE;
    jump = false;
    int status = trySeek ? seek(seconds) : 0;
    if (status >= 0) status = select_frame(seconds);
    if (status < 0 && trySeek && !interrupted && !media.read_failed()) {
        // Missing or inaccurate keyframe index. Reopen once and stay sequential.
        linear = true;
        if (auto error = open()) return error;
        status = select_frame(seconds);
    }
    if (interrupted) return Response::failure(ErrorId::Cancelled, "Preview cancelled.");
    if (status == AVERROR_EOF) {
        return Response::failure(ErrorId::InvalidRange, "The video ends before the sample at " +
                                 std::to_string(seconds) + " seconds.");
    }
    if (status < 0) {
        if (media.read_failed()) return Response::failure(ErrorId::UnreadableInput, "Cannot read the video file.");
        return Response::failure(ErrorId::PreviewFailed, "Cannot decode the video frame at " +
                                 std::to_string(seconds) + " seconds.");
    }
    return std::nullopt;
}

std::optional<Response> VideoReader::frame_count(Integer& count) {
    // An edit list can hide samples used only to decode the first visible frame.
    // A partial index (e.g. keyframes only) cannot tell us how many are visible.
    const int entries = avformat_index_get_entries_count(media.stream);
    if (entries > 0 && entries == media.stream->nb_frames) {
        count = entries;
        for (int i = 0; i < entries; ++i) {
            if (interrupted) return Response::failure(ErrorId::Cancelled, "Preview cancelled.");
            const auto* entry = avformat_index_get_entry(media.stream, i);
            if (!entry) {
                count = 0;
                break;
            }
            if (entry->flags & AVINDEX_DISCARD_FRAME) --count;
        }
        linear = count != entries;
        if (count > 0) return std::nullopt;
    }

    double seconds;
    return scan(count, seconds);
}

std::optional<Response> VideoReader::track_duration(double& seconds) {
    if (media.stream->duration > 0) {
        seconds = time_in_seconds(media.stream->duration, media.stream->time_base);
        return std::nullopt;
    }
    // Container duration can include a longer soundtrack. Use the end of the
    // last displayed video frame if the track itself has no duration.
    Integer count;
    return scan(count, seconds);
}

std::optional<Response> VideoReader::scan(Integer& count, double& seconds) {
    count = 0;
    int status;
    while ((status = decode_next()) >= 0) {
        ++count;
        av_frame_unref(media.frame);
    }
    if (interrupted) return Response::failure(ErrorId::Cancelled, "Preview cancelled.");
    if (media.read_failed()) return Response::failure(ErrorId::UnreadableInput, "Cannot read the video file.");
    if (status != AVERROR_EOF || !count) {
        return Response::failure(ErrorId::PreviewFailed, "Cannot read the video's displayable frames.");
    }
    seconds = decodedEnd;
    linear = true;
    return open();
}

bool VideoReader::keyframe_ahead(Integer ticks) const {
    const auto target = av_sat_add64(origin, ticks);
    const auto* key = avformat_index_get_entry_from_timestamp(media.stream, target, AVSEEK_FLAG_BACKWARD);
    return key && before(decodedEnd, time_in_seconds(av_sat_sub64(key->timestamp, origin), media.stream->time_base));
}

std::optional<Response> VideoReader::sample(double seconds, bool& fresh) {
    const auto ticks = seconds * media.stream->time_base.den / media.stream->time_base.num;
    jump = !linear && current->data[0] && ticks < double(std::numeric_limits<Integer>::max()) &&
           keyframe_ahead(static_cast<Integer>(ticks));
    if (auto error = read_at(seconds)) return error;
    fresh = changed;
    return std::nullopt;
}

// Seek by frame number only on constant-rate video. Keep decoding in order
// until a later keyframe would skip work.
std::optional<Integer> VideoReader::indexed_time(Integer index) const {
    if (linear || frameIndex < 0 || index <= frameIndex + 1 || media.stream->start_time == AV_NOPTS_VALUE) {
        return std::nullopt;
    }
    const auto rate = media.stream->avg_frame_rate;
    if (rate.num <= 0 || rate.den <= 0 || av_cmp_q(rate, media.stream->r_frame_rate) != 0 ||
        av_rescale_q(media.stream->nb_frames, av_inv_q(rate), media.stream->time_base) != media.stream->duration) {
        return std::nullopt;
    }
    const auto ticks = av_rescale_q(index, av_inv_q(rate), media.stream->time_base);
    if (!keyframe_ahead(ticks)) return std::nullopt;
    return ticks;
}

std::optional<Response> VideoReader::pending_frame() {
    if (media.frame->data[0] || decode_next() >= 0) return std::nullopt;
    if (interrupted) return Response::failure(ErrorId::Cancelled, "Preview cancelled.");
    if (media.read_failed()) return Response::failure(ErrorId::UnreadableInput, "Cannot read the video file.");
    return Response::failure(ErrorId::PreviewFailed, "Cannot decode video frame " +
                             std::to_string(frameIndex + 1) + ".");
}

std::optional<Response> VideoReader::prepare_tiles() {
    if (!preview.needs_size()) return std::nullopt;
    // Keep the first frame queued for the first tile, including its display matrix.
    if (auto error = pending_frame()) return error;
    const auto size = display_size(media, media.frame, orientation(media.frame, media.stream->codecpar));
    return preview.resolve_size(size.width, size.height);
}

std::optional<Response> VideoReader::draw_frame(Integer index, CGContextRef tile, double& seconds) {
    if (auto ticks = indexed_time(index)) {
        const auto stamp = time_in_seconds(*ticks, media.stream->time_base);
        if (seek(stamp) >= 0 && select_frame(stamp) >= 0 &&
            current->best_effort_timestamp == av_sat_add64(origin, *ticks)) {
            frameIndex = index;
        } else {
            if (interrupted) return Response::failure(ErrorId::Cancelled, "Preview cancelled.");
            if (media.read_failed()) return Response::failure(ErrorId::UnreadableInput, "Cannot read the video file.");
            linear = true;
            if (auto error = open()) return error;
        }
    }
    while (frameIndex < index) {
        if (auto error = pending_frame()) return error;
        av_frame_unref(current);
        av_frame_move_ref(current, media.frame);
        ++frameIndex;
    }
    const auto stamp = current->best_effort_timestamp;
    seconds = stamp == AV_NOPTS_VALUE ? nextStart : time_in_seconds(av_sat_sub64(stamp, origin), media.stream->time_base);
    return render(tile);
}

std::optional<Response> VideoReader::render(CGContextRef tile) {
    auto* frame = current;
    const auto transform = orientation(frame, media.stream->codecpar);
    const auto display = display_size(media, frame, transform);
    if (auto error = preview.resolve_size(display.width, display.height)) return error;
    const auto bounds = preview.layout(display.width, display.height);
    const auto size = bounds.image.size;
    auto rgba = managed<av_frame_free>(av_frame_alloc());
    rgba->width = transform.a == 0 ? size.height : size.width;
    rgba->height = transform.a == 0 ? size.width : size.height;
    rgba->format = AV_PIX_FMT_RGBA;
    rgba->colorspace = AVCOL_SPC_RGB;
    rgba->color_range = AVCOL_RANGE_JPEG;
    if (sws_scale_frame(scaler, rgba.get(), frame) < 0 || rgba->linesize[0] < rgba->width * 4) {
        return Response::failure(ErrorId::PreviewFailed, "Cannot convert the video frame to RGBA.");
    }
    const auto stride = static_cast<std::size_t>(rgba->linesize[0]);
    auto data = owned(CGDataProviderCreateWithData(nullptr, rgba->data[0], stride * rgba->height, nullptr));
    auto space = owned(CGColorSpaceCreateWithName(kCGColorSpaceSRGB));
    if (!data || !space) return Response::failure(ErrorId::PreviewFailed, "Cannot prepare the video frame.");
    auto image = owned(CGImageCreate(rgba->width, rgba->height, 8, 32, stride, space.get(),
                                     kCGImageAlphaLast | kCGBitmapByteOrder32Big, data.get(),
                                     nullptr, false, kCGRenderingIntentDefault));
    if (!image) return Response::failure(ErrorId::PreviewFailed, "Cannot draw the video frame.");
    if (tile) {
        CGContextSaveGState(tile);
        CGContextTranslateCTM(tile, (preview.width.value - bounds.width) / 2, (preview.height.value - bounds.height) / 2);
        preview.draw(tile, image.get(), bounds, transform);
        CGContextRestoreGState(tile);
        return std::nullopt;
    }
    return preview.encode(image.get(), bounds, transform, encoded);
}

}
