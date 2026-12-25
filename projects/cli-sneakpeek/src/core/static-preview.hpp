#pragma once

#include "preview.hpp"

#include <CoreGraphics/CoreGraphics.h>

#include <webp/mux_types.h>

#include <memory>
#include <type_traits>

namespace sneakpeek {

template<class T>
auto owned(T object) {
    return std::unique_ptr<std::remove_pointer_t<T>, decltype(&CFRelease)>(object, CFRelease);
}

using Bitmap = decltype(owned(CGContextRef{}));
Bitmap make_bitmap(int width, int height);

enum class ImageOrigin { File, Artwork };

struct Layout {
    int width, height;
    CGRect image;
    double decodeSize;
};

struct WebPImage {
    WebPData data{};
    int width = 0, height = 0;

    WebPImage() = default;
    WebPImage(const WebPImage&) = delete;
    WebPImage& operator=(const WebPImage&) = delete;
    ~WebPImage() { WebPDataClear(&data); }
};

struct StaticPreview : Preview {
    arg_width<Integer> width;
    arg_height<Integer> height;
    arg_fit<Text> fit;
    arg_quality<Integer> quality;
    Integer autoLongestEdge = 0;
    CGSize resolvedSource{};

    StaticPreview(arg_input<Text> input, arg_output<Text> output, arg_overwrite_output<bool> overwrite, arg_operation<Text> operation,
                  arg_width<Integer> width, arg_height<Integer> height, arg_fit<Text> fit, arg_quality<Integer> quality)
        : Preview{input, output, overwrite, operation}, width(width), height(height), fit(fit), quality(quality) {}

    StaticPreview(arg_input<Text> input, arg_output<Text> output, arg_overwrite_output<bool> overwrite, arg_operation<Text> operation,
                  arg_width<Dimension> width, arg_height<Dimension> height, arg_fit<Text> fit,
                  arg_quality<Integer> quality, Integer autoEdge);

    bool needs_size() const { return !width.value || !height.value; }
    std::optional<Response> resolve_size(double sourceWidth, double sourceHeight);
    Layout layout(double sourceWidth, double sourceHeight, bool vector = false) const;
    void draw(CGContextRef context, CGImageRef image, const Layout& bounds, CGAffineTransform orientation) const;
    std::optional<Response> encode_bitmap(CGContextRef context, const Layout& bounds, WebPImage& result) const;
    std::optional<Response> encode(CGImageRef image, const Layout& bounds,
                                   CGAffineTransform orientation, WebPImage& result) const;
    std::optional<Response> encode_rgba(const std::uint8_t* pixels, const Layout& bounds,
                                        int stride, WebPImage& result) const;
    Response save_webp(const WebPImage& image) const;
    Response save_image(CFDataRef data, ImageOrigin origin);
};

}
