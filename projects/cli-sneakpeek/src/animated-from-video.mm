#include "video.hpp"

#include <webp/decode.h>
#include <webp/mux.h>

#include <algorithm>
#include <cmath>
#include <limits>

namespace sneakpeek {
namespace {

Response mux_error() {
    return Response::failure(ErrorId::PreviewFailed, "Cannot encode the animated WebP preview.");
}

bool append(WebPMux* mux, const WebPImage& image, int duration) {
    WebPMuxFrameInfo frame{};
    frame.id = WEBP_CHUNK_ANMF;
    frame.bitstream = image.data;
    frame.duration = duration;
    frame.blend_method = WEBP_MUX_NO_BLEND;
    return WebPMuxPushFrame(mux, &frame, 1) == WEBP_MUX_OK;
}

}

Response SneakPeek::run_animated_from_video(
    arg_input<Text> input, arg_output<Text> output, arg_overwrite_output<bool> overwrite, arg_type<Text> type,
    arg_width<Integer> width, arg_height<Integer> height, arg_fit<Text> fit, arg_quality<Integer> quality,
    arg_start_time<double> start, arg_end_time<double> end, arg_cut_count<Integer> count,
    arg_cut_duration<double> duration, arg_frames_per_second<Integer> fps) {
    StaticPreview preview{input, output, overwrite, type, width, height, fit, quality};
    if (auto error = preview.prepare()) return *error;
    VideoReader video(preview);
    if (auto error = video.open()) return *error;
    if (const auto length = video.duration(); length && end.value > *length) {
        // ffprobe reports seconds to six decimals. Accept that same endpoint
        // when the last frame ends between two microseconds.
        constexpr double microseconds = 1'000'000;
        if (end.value > std::round(*length * microseconds) / microseconds) {
            return Response::failure(ErrorId::InvalidRange, "--end-time exceeds the video duration of " +
                                     std::to_string(*length) + " seconds.");
        }
    }

    // Each cut starts at the beginning of an equal part of the source range.
    const double spacing = (end.value - start.value) / count.value;
    if (std::fma(count.value, duration.value, start.value) >
        std::nextafter(end.value, std::numeric_limits<double>::infinity())) {
        return Response::failure(ErrorId::InvalidRange,
            "--cut-count times --cut-duration must fit between --start-time and --end-time.");
    }
    const double samples = std::round(duration.value * fps.value);
    if (samples * count.value > std::numeric_limits<int>::max()) {
        return Response::failure(ErrorId::InvalidRange, "The requested animation has too many WebP frames.");
    }
    const auto frames = static_cast<int>(samples);
    std::unique_ptr<WebPMux, decltype(&WebPMuxDelete)> mux(WebPMuxNew(), WebPMuxDelete);
    const WebPMuxAnimParams loop{0, 0};
    if (!mux || WebPMuxSetAnimationParams(mux.get(), &loop) != WEBP_MUX_OK) return mux_error();

    WebPImage animation;
    Integer elapsed = 0;
    for (Integer cut = 0; cut < count.value; ++cut) {
        const double first = std::fma(cut, spacing, start.value);
        video.begin_cut(first, std::min(first + duration.value, end.value));
        for (int i = 0; i < frames; ++i) {
            const double seconds = first + double(i) / fps.value;
            if (auto error = video.capture(seconds)) return *error;
            const auto& image = video.image();
            if (elapsed == 0) {
                animation.width = image.width;
                animation.height = image.height;
            } else if (image.width != animation.width || image.height != animation.height) {
                return Response::failure(ErrorId::PreviewFailed, "The video changed preview dimensions between frames.");
            }

            // Round absolute output times, not each frame delay. This keeps
            // fractional frame periods and cut boundaries from accumulating drift.
            const double until = i + 1 == frames ? (cut + 1) * duration.value
                                                 : cut * duration.value + double(i + 1) / fps.value;
            const Integer next = std::llround(until * 1000);
            int delay = static_cast<int>(next - elapsed);
            if (count.value == 1 && frames == 1) {
                // libwebpmux strips animation timing from a lone full-canvas frame.
                // Split its hold into two identical frames to preserve the loop.
                if (!append(mux.get(), image, delay / 2)) return mux_error();
                delay -= delay / 2;
            }
            if (!append(mux.get(), image, delay)) return mux_error();
            elapsed = next;
        }
    }
    if (interrupted) return Response::failure(ErrorId::Cancelled, "Preview cancelled.");
    if (WebPMuxAssemble(mux.get(), &animation.data) != WEBP_MUX_OK) return mux_error();
    mux.reset();
    WebPBitstreamFeatures info{};
    if (WebPGetFeatures(animation.data.bytes, animation.data.size, &info) != VP8_STATUS_OK ||
        !info.has_animation || info.width != animation.width || info.height != animation.height) return mux_error();
    return preview.save_webp(animation);
}

}
