#include "video-sheet.hpp"

#import <CoreText/CoreText.h>
#import <Foundation/Foundation.h>

#include <algorithm>
#include <cmath>
#include <limits>

extern "C" {
#include <libavutil/mathematics.h>
}

namespace sneakpeek {
namespace {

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
    arg_operation<Text> operation, arg_input<Text> input, arg_output<Text> output, arg_overwrite_output<bool> overwrite,
    arg_tile_width<Dimension> width, arg_tile_height<Dimension> height, arg_fit<Text> fit, arg_quality<Integer> quality,
    arg_tile_rows<Integer> rows, arg_tile_columns<Integer> columns, arg_include_timestamps<bool> timestamps) {
    StaticPreview preview{input, output, overwrite, operation, {width.value}, {height.value}, fit, quality,
                          constants_contact_sheet_from_video::auto_longest_edge};
    if (auto error = preview.prepare()) return *error;
    VideoReader video(preview);
    if (auto error = video.open()) return *error;

    const Integer capacity = rows.value * columns.value;
    Integer frames = 1;
    if (capacity > 1) {
        if (auto error = video.frame_count(frames)) return *error;
    }
    const Integer count = std::min(frames, capacity);
    if (auto error = video.prepare_tiles()) return *error;
    VideoSheet sheet{preview.width.value, preview.height.value, columns.value};
    if (auto error = sheet.allocate(count)) return *error;
    auto font = owned(timestamps.value ? CTFontCreateWithName(CFSTR("Menlo-Bold"),
        std::clamp(std::round(sheet.height * 0.10), 11.0, 32.0), nullptr) : nullptr);
    if (timestamps.value && !font) return Response::failure(ErrorId::PreviewFailed, "Cannot load the timestamp font.");

    // Include both endpoints. av_rescale rounds each position independently
    // without overflowing the intermediate product, even on long videos.
    for (Integer i = 0; i < count; ++i) {
        @autoreleasepool {
            const Integer index = count == 1 ? 0 : av_rescale(i, frames - 1, count - 1);
            auto error = sheet.draw(i, [&](CGContextRef tile) -> std::optional<Response> {
                double seconds;
                if (auto failure = video.draw_frame(index, tile, seconds)) return failure;
                if (font && !timestamp(tile, font.get(), seconds, sheet.width, sheet.height)) {
                    return Response::failure(ErrorId::PreviewFailed, "Cannot draw the frame timestamp.");
                }
                return std::nullopt;
            });
            if (error) return *error;
            worker::progress(int((i + 1) * 99 / count));
        }
    }
    WebPImage result;
    if (auto error = preview.encode_bitmap(sheet.bitmap.get(), sheet.bounds(count), result)) return *error;
    return preview.save_webp(result);
}

}
