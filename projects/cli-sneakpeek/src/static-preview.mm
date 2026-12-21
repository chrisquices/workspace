#include "static-preview.hpp"

#import <Foundation/Foundation.h>
#import <ImageIO/ImageIO.h>

#include <webp/decode.h>
#include <webp/encode.h>

#include <algorithm>
#include <cmath>

namespace sneakpeek {

Bitmap make_bitmap(int width, int height) {
    auto space = owned(CGColorSpaceCreateWithName(kCGColorSpaceSRGB));
    return owned(CGBitmapContextCreate(nullptr, width, height, 8, 0, space.get(),
                                       kCGImageAlphaPremultipliedLast | kCGBitmapByteOrder32Big));
}

void StaticPreview::draw(CGContextRef context, CGImageRef image, const Layout& bounds,
                         CGAffineTransform orientation) const {
    CGContextSaveGState(context);
    CGContextClipToRect(context, CGRectMake(0, 0, bounds.width, bounds.height));
    if (fit.value == "pad") {
        constexpr double charcoal = 0x18 / 255.0;
        CGContextSetRGBFillColor(context, charcoal, charcoal, charcoal, 1);
        CGContextFillRect(context, CGRectMake(0, 0, bounds.width, bounds.height));
    }
    CGContextClearRect(context, bounds.image);
    CGContextSetBlendMode(context, kCGBlendModeCopy);
    CGContextSetInterpolationQuality(context, kCGInterpolationHigh);
    CGContextTranslateCTM(context, CGRectGetMidX(bounds.image), CGRectGetMidY(bounds.image));
    CGContextConcatCTM(context, orientation);
    const auto size = bounds.image.size;
    const auto width = orientation.a == 0 ? size.height : size.width;
    const auto height = orientation.a == 0 ? size.width : size.height;
    CGContextDrawImage(context, CGRectMake(-width / 2, -height / 2, width, height), image);
    CGContextRestoreGState(context);
}

std::optional<Response> StaticPreview::encode_bitmap(CGContextRef context, const Layout& bounds, WebPImage& result) const {
    if (bounds.width < 1 || bounds.height < 1 || std::size_t(bounds.width) > CGBitmapContextGetWidth(context) ||
        std::size_t(bounds.height) > CGBitmapContextGetHeight(context)) {
        return Response::failure(ErrorId::PreviewFailed, "The preview exceeds its bitmap dimensions.");
    }
    CGContextFlush(context);
    auto* bytes = static_cast<std::uint8_t*>(CGBitmapContextGetData(context));
    const auto stride = CGBitmapContextGetBytesPerRow(context);
    // Core Graphics premultiplies RGB by alpha. WebP needs straight RGBA.
    for (int row = 0; row < bounds.height && !interrupted; ++row) {
        auto* pixel = bytes + row * stride;
        for (int col = 0; col < bounds.width; ++col, pixel += 4) {
            const int alpha = pixel[3];
            if (alpha == 0 || alpha == 255) continue;
            for (int channel = 0; channel < 3; ++channel) {
                pixel[channel] = std::min(255, (pixel[channel] * 255 + alpha / 2) / alpha);
            }
        }
    }
    return encode_rgba(bytes, bounds, stride, result);
}

std::optional<Response> StaticPreview::encode_rgba(const std::uint8_t* pixels, const Layout& bounds,
                                                   int stride, WebPImage& result) const {
    if (interrupted) return Response::failure(ErrorId::Cancelled, "Preview cancelled.");
    std::uint8_t* encoded = nullptr;
    WebPDataClear(&result.data);
    const auto size = WebPEncodeRGBA(pixels, bounds.width, bounds.height, stride, quality.value, &encoded);
    result.data = {encoded, size};
    if (interrupted) return Response::failure(ErrorId::Cancelled, "Preview cancelled.");
    if (!size || !WebPGetInfo(encoded, size, &result.width, &result.height) ||
        result.width != bounds.width || result.height != bounds.height) {
        return Response::failure(ErrorId::PreviewFailed, "Cannot encode a valid WebP preview.");
    }
    return std::nullopt;
}

Layout StaticPreview::layout(double sourceWidth, double sourceHeight, bool vector) const {
    const auto x = width.value / sourceWidth;
    const auto y = height.value / sourceHeight;
    const auto requested = fit.value == "cover" || fit.value == "fill" ? std::max(x, y) : std::min(x, y);
    const auto scale = vector ? requested : std::min(1.0, requested);
    const auto pixels = [](double n) { return std::max(1.0, std::round(n)); };
    double drawWidth = pixels(sourceWidth * scale);
    double drawHeight = pixels(sourceHeight * scale);
    if (fit.value == "fill") {
        drawWidth = vector ? width.value : std::min<double>(sourceWidth, width.value);
        drawHeight = vector ? height.value : std::min<double>(sourceHeight, height.value);
    }
    double canvasWidth = drawWidth;
    double canvasHeight = drawHeight;
    if (fit.value == "cover") {
        canvasWidth = pixels(width.value * scale / requested);
        canvasHeight = pixels(height.value * scale / requested);
    } else if (fit.value == "pad") {
        canvasWidth = width.value;
        canvasHeight = height.value;
    }
    const auto rect = CGRectMake(std::floor((canvasWidth - drawWidth) / 2),
                                 std::floor((canvasHeight - drawHeight) / 2), drawWidth, drawHeight);
    return {static_cast<int>(canvasWidth), static_cast<int>(canvasHeight), rect,
            std::ceil(std::max(sourceWidth, sourceHeight) * scale)};
}

std::optional<Response> StaticPreview::encode(CGImageRef image, const Layout& bounds,
                                              CGAffineTransform orientation, WebPImage& result) const {
    auto context = make_bitmap(bounds.width, bounds.height);
    if (!context) return Response::failure(ErrorId::PreviewFailed, "Cannot allocate the preview bitmap.");
    draw(context.get(), image, bounds, orientation);
    if (interrupted) return Response::failure(ErrorId::Cancelled, "Preview cancelled.");
    const auto alphaInfo = CGImageGetAlphaInfo(image);
    if (alphaInfo == kCGImageAlphaNone || alphaInfo == kCGImageAlphaNoneSkipFirst ||
        alphaInfo == kCGImageAlphaNoneSkipLast) {
        // ImageIO can report success when the system decoder never drew the opaque frame.
        CGContextFlush(context.get());
        const auto* bytes = static_cast<const std::uint8_t*>(CGBitmapContextGetData(context.get()));
        const auto stride = CGBitmapContextGetBytesPerRow(context.get());
        const auto center = (bounds.height - 1) / 2 * stride + (bounds.width - 1) / 2 * 4;
        if (!bytes[center + 3]) return Response::failure(ErrorId::PreviewFailed, "Cannot draw the decoded image.");
        return encode_rgba(bytes, bounds, stride, result);
    }
    return encode_bitmap(context.get(), bounds, result);
}

Response StaticPreview::save_image(CFDataRef data, ImageOrigin origin) const {
    const bool artwork = origin == ImageOrigin::Artwork;
    auto images = owned(CGImageSourceCreateWithData(data, nullptr));
    const auto identifier = images ? CGImageSourceGetType(images.get()) : nullptr;
    // ImageIO can also rasterize PDFs. Only the document renderer may handle them.
    if (!identifier || CFEqual(identifier, CFSTR("com.adobe.pdf")) || !CGImageSourceGetCount(images.get())) {
        if (artwork) return Response::failure(ErrorId::PreviewFailed, "Cannot decode the embedded artwork.");
        return Response::failure(ErrorId::UnsupportedInput, "The input is not a supported image.");
    }

    NSDictionary* properties = CFBridgingRelease(CGImageSourceCopyPropertiesAtIndex(images.get(), 0, nullptr));
    auto sourceWidth = [properties[(__bridge NSString*)kCGImagePropertyPixelWidth] doubleValue];
    auto sourceHeight = [properties[(__bridge NSString*)kCGImagePropertyPixelHeight] doubleValue];
    const auto orientation = [properties[(__bridge NSString*)kCGImagePropertyOrientation] integerValue];
    if (orientation >= 5 && orientation <= 8) std::swap(sourceWidth, sourceHeight);
    if (!std::isfinite(sourceWidth) || !std::isfinite(sourceHeight) || sourceWidth <= 0 || sourceHeight <= 0) {
        return Response::failure(ErrorId::PreviewFailed, artwork ? "Cannot determine the embedded artwork dimensions."
                                                                : "Cannot determine the source image dimensions.");
    }

    const auto bounds = layout(sourceWidth, sourceHeight, CFEqual(identifier, CFSTR("public.svg-image")));
    NSDictionary* options = @{
        (__bridge NSString*)kCGImageSourceCreateThumbnailFromImageAlways: @YES,
        (__bridge NSString*)kCGImageSourceCreateThumbnailWithTransform: @YES,
        (__bridge NSString*)kCGImageSourceThumbnailMaxPixelSize: @(bounds.decodeSize),
        (__bridge NSString*)kCGImageSourceShouldCacheImmediately: @YES
    };
    auto image = owned(CGImageSourceCreateThumbnailAtIndex(images.get(), 0, (__bridge CFDictionaryRef)options));
    if (interrupted) return Response::failure(ErrorId::Cancelled, "Preview cancelled.");
    if (!image || CGImageSourceGetStatusAtIndex(images.get(), 0) < kCGImageStatusComplete) {
        return Response::failure(ErrorId::PreviewFailed, artwork ? "Cannot decode the embedded artwork."
                                                                : "Cannot decode the first image frame.");
    }
    images.reset();

    WebPImage result;
    if (auto error = encode(image.get(), bounds, CGAffineTransformIdentity, result)) return *error;
    return save_webp(result);
}

Response StaticPreview::save_webp(const WebPImage& image) const {
    if (interrupted) return Response::failure(ErrorId::Cancelled, "Preview cancelled.");
    if (auto error = publish(fs::path(output.value), source, overwrite.value, image.data.bytes, image.data.size)) {
        return *error;
    }
    return Response::success({{"type", type.value}, {"input", input.value}, {"format", "webp"},
                              {"outputs", {output.value}}, {"width", image.width}, {"height", image.height}});
}

}
