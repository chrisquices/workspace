#pragma once

#include "video.hpp"

#include <webp/encode.h>

#include <algorithm>

namespace sneakpeek {

struct VideoSheet {
    Integer width, height, columns;
    Bitmap bitmap{nullptr, CFRelease};

    Integer x(Integer tile) const { return (tile % columns) * width; }
    Integer y(Integer tile) const { return (tile / columns) * height; }
    Integer max_rows() const { return WEBP_MAX_DIMENSION / height; }

    Layout bounds(Integer count) const {
        return {static_cast<int>(std::min(count, columns) * width),
                static_cast<int>(y(count - 1) + height), {}, 0};
    }

    std::optional<Response> allocate(Integer count) {
        const Integer across = std::min(count, columns);
        const Integer down = 1 + (count - 1) / columns;
        if (across > WEBP_MAX_DIMENSION / width) return too_large(across, width, "width", "columns");
        if (down > max_rows()) return too_large(down, height, "height", "rows");
        const auto size = bounds(count);
        bitmap = make_bitmap(size.width, size.height);
        if (!bitmap) return Response::failure(ErrorId::PreviewFailed, "Cannot allocate the video sheet.");
        CGContextClearRect(bitmap.get(), CGRectMake(0, 0, size.width, size.height));
        return std::nullopt;
    }

    template<class Draw>
    std::optional<Response> draw(Integer tile, Draw render) const {
        // WebVTT uses the top-left origin. Core Graphics uses the bottom left.
        auto context = bitmap.get();
        CGContextSaveGState(context);
        CGContextTranslateCTM(context, x(tile), CGBitmapContextGetHeight(context) - y(tile) - height);
        CGContextClipToRect(context, CGRectMake(0, 0, width, height));
        auto error = render(context);
        CGContextRestoreGState(context);
        return error;
    }

private:
    static Response too_large(Integer tiles, Integer size, const char* dimension, const char* axis) {
        return Response::failure(ErrorId::InvalidRange, "The sheet needs " + std::to_string(tiles) + " " + axis +
            ". At --tile-" + dimension + " " + std::to_string(size) + ", WebP's " + std::to_string(WEBP_MAX_DIMENSION) +
            "-pixel limit allows at most " + std::to_string(WEBP_MAX_DIMENSION / size) + ". Reduce --tile-" +
            dimension + " or --tile-" + axis + ".");
    }
};

}
