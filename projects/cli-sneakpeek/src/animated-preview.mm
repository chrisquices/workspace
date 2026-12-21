#include "animated-preview.hpp"

#include <webp/decode.h>
#include <webp/format_constants.h>

#include <cmath>

namespace sneakpeek {
namespace {

Response mux_error() {
    return Response::failure(ErrorId::PreviewFailed, "Cannot encode the animated WebP preview.");
}

bool push_frame(WebPMux* mux, const WebPImage& image, int duration) {
    WebPMuxFrameInfo frame{};
    frame.id = WEBP_CHUNK_ANMF;
    frame.bitstream = image.data;
    frame.duration = duration;
    frame.blend_method = WEBP_MUX_NO_BLEND;
    return WebPMuxPushFrame(mux, &frame, 1) == WEBP_MUX_OK;
}

}

std::optional<Response> WebPAnimation::append(const WebPImage& image, double until) {
    if (interrupted) return Response::failure(ErrorId::Cancelled, "Preview cancelled.");
    if (!mux) return mux_error();
    if (elapsed == 0) {
        animation.width = image.width;
        animation.height = image.height;
    } else if (image.width != animation.width || image.height != animation.height) {
        return Response::failure(ErrorId::PreviewFailed, "The preview dimensions changed between frames.");
    }

    // Round absolute timestamps to avoid accumulating drift over many frames.
    const double next = std::round(until * 1000);
    const double delay = next - elapsed;
    if (!std::isfinite(delay) || delay < 1 || delay >= MAX_DURATION) {
        return Response::failure(ErrorId::InvalidRange, "WebP frame duration must be between 1 and " +
                                 std::to_string(MAX_DURATION - 1) + " milliseconds.");
    }
    int milliseconds = static_cast<int>(delay);
    if (single) {
        // libwebpmux strips animation timing from one full-canvas frame.
        // Split its hold into two identical frames to preserve the loop.
        if (!push_frame(mux.get(), image, milliseconds / 2)) return mux_error();
        milliseconds -= milliseconds / 2;
    }
    if (!push_frame(mux.get(), image, milliseconds)) return mux_error();
    elapsed = static_cast<Integer>(next);
    return std::nullopt;
}

Response WebPAnimation::save(const StaticPreview& preview) {
    if (interrupted) return Response::failure(ErrorId::Cancelled, "Preview cancelled.");
    const WebPMuxAnimParams loop{0, 0};
    if (!mux || WebPMuxSetAnimationParams(mux.get(), &loop) != WEBP_MUX_OK) return mux_error();
    if (WebPMuxAssemble(mux.get(), &animation.data) != WEBP_MUX_OK) return mux_error();
    mux.reset();
    WebPBitstreamFeatures info{};
    if (WebPGetFeatures(animation.data.bytes, animation.data.size, &info) != VP8_STATUS_OK ||
        !info.has_animation || info.width != animation.width || info.height != animation.height) return mux_error();
    return preview.save_webp(animation);
}

}
