#include "video.hpp"

#import <CoreText/CoreText.h>
#import <Foundation/Foundation.h>

#include <webp/encode.h>

#include <algorithm>
#include <cmath>
#include <limits>

extern "C" {
#include <libavutil/mathematics.h>
}

namespace sneakpeek {
namespace {

Response too_large(Integer tiles, Integer size, const char* dimension, const char* axis) {
    return Response::failure(ErrorId::InvalidRange, "The sheet needs " + std::to_string(tiles) + " " + axis +
        ". At --tile-" + dimension + " " + std::to_string(size) + ", WebP's " + std::to_string(WEBP_MAX_DIMENSION) +
        "-pixel limit allows at most " + std::to_string(WEBP_MAX_DIMENSION / size) + ". Reduce --tile-" +
        dimension + " or --tile-" + axis + ".");
}

bool timestamp(CGContextRef context, CTFontRef font, double seconds, double width, double height) {
    if (!std::isfinite(seconds) || seconds * 1000 >= double(std::numeric_limits<long long>::max())) return false;
    const auto ms = std::llround(std::max(0.0, seconds) * 1000);
    NSString* time = [NSString stringWithFormat:@"%02lld:%02lld.%03lld",
                      ms / 60000 % 60, ms / 1000 % 60, ms % 1000];
    if (ms >= 3600000) time = [NSString stringWithFormat:@"%lld:%@", ms / 3600000, time];
    NSAttributedString* text = [[NSAttributedString alloc] initWithString:time attributes:@{
        (__bridge NSString*)kCTFontAttributeName: (__bridge id)font,
        (__bridge NSString*)kCTForegroundColorFromContextAttributeName: @YES
    }];
    auto line = owned(CTLineCreateWithAttributedString((__bridge CFAttributedStringRef)text));
    if (!line) return false;

    CGFloat ascent, descent;
    const double length = CTLineGetTypographicBounds(line.get(), &ascent, &descent, nullptr);
    const double inset = std::ceil(CTFontGetSize(font) / 3);
    const double boxWidth = std::ceil(length) + 2 * inset;
    const double boxHeight = std::ceil(ascent + descent) + inset;
    const double scale = std::min({1.0, width / (boxWidth + 2 * inset), height / (boxHeight + 2 * inset)});
    CGContextTranslateCTM(context, width - (boxWidth + inset) * scale, inset * scale);
    CGContextScaleCTM(context, scale, scale);
    auto background = owned(CGPathCreateWithRoundedRect(CGRectMake(0, 0, boxWidth, boxHeight), inset, inset, nullptr));
    if (!background) return false;
    CGContextAddPath(context, background.get());
    CGContextSetRGBFillColor(context, 0, 0, 0, 0.76);
    CGContextFillPath(context);
    CGContextSetRGBFillColor(context, 1, 1, 1, 1);
    CGContextSetTextMatrix(context, CGAffineTransformIdentity);
    CGContextSetTextPosition(context, inset, std::round(descent + inset / 2));
    CTLineDraw(line.get(), context);
    return true;
}

}

Response SneakPeek::run_contact_sheet_from_video(
    arg_input<Text> input, arg_output<Text> output, arg_overwrite_output<bool> overwrite, arg_type<Text> type,
    arg_tile_width<Integer> width, arg_tile_height<Integer> height, arg_fit<Text> fit, arg_quality<Integer> quality,
    arg_tile_rows<Integer> rows, arg_tile_columns<Integer> columns, arg_include_timestamps<bool> timestamps) {
    StaticPreview preview{input, output, overwrite, type, {width.value}, {height.value}, fit, quality};
    if (auto error = preview.prepare()) return *error;
    VideoReader video(preview);
    if (auto error = video.open()) return *error;

    const Integer capacity = rows.value * columns.value;
    Integer frames = 1;
    if (capacity > 1) {
        if (auto error = video.frame_count(frames)) return *error;
    }
    const Integer count = std::min(frames, capacity);
    const Integer across = std::min(count, columns.value);
    const Integer down = 1 + (count - 1) / across;
    if (across > WEBP_MAX_DIMENSION / width.value) return too_large(across, width.value, "width", "columns");
    if (down > WEBP_MAX_DIMENSION / height.value) return too_large(down, height.value, "height", "rows");
    const int sheetWidth = across * width.value;
    const int sheetHeight = down * height.value;
    auto bitmap = make_bitmap(sheetWidth, sheetHeight);
    if (!bitmap) return Response::failure(ErrorId::PreviewFailed, "Cannot allocate the contact sheet.");
    CGContextClearRect(bitmap.get(), CGRectMake(0, 0, sheetWidth, sheetHeight));
    auto font = owned(timestamps.value ? CTFontCreateWithName(CFSTR("Menlo-Bold"),
        std::clamp(std::round(height.value * 0.10), 11.0, 32.0), nullptr) : nullptr);
    if (timestamps.value && !font) return Response::failure(ErrorId::PreviewFailed, "Cannot load the timestamp font.");

    // Include both endpoints. av_rescale rounds each position independently
    // without overflowing the intermediate product, even on long videos.
    for (Integer i = 0; i < count; ++i) {
        @autoreleasepool {
            const Integer index = count == 1 ? 0 : av_rescale(i, frames - 1, count - 1);
            const Integer x = (i % across) * width.value;
            const Integer y = (down - 1 - i / across) * height.value;
            CGContextSaveGState(bitmap.get());
            CGContextTranslateCTM(bitmap.get(), x, y);
            CGContextClipToRect(bitmap.get(), CGRectMake(0, 0, width.value, height.value));
            double seconds;
            if (auto error = video.draw_frame(index, bitmap.get(), seconds)) return *error;
            if (font && !timestamp(bitmap.get(), font.get(), seconds, width.value, height.value)) {
                return Response::failure(ErrorId::PreviewFailed, "Cannot draw the frame timestamp.");
            }
            CGContextRestoreGState(bitmap.get());
        }
    }
    WebPImage result;
    if (auto error = preview.encode_bitmap(bitmap.get(), result)) return *error;
    return preview.save_webp(result);
}

}
