#include "static-preview.hpp"

#import <Foundation/Foundation.h>
#import <ImageIO/ImageIO.h>

#include <cmath>
#include <sys/mman.h>

namespace sneakpeek {

Response SneakPeek::run_static_from_image(
    arg_input<Text> input, arg_output<Text> output, arg_overwrite_output<bool> overwrite, arg_type<Text> type,
    arg_width<Integer> width, arg_height<Integer> height, arg_fit<Text> fit, arg_quality<Integer> quality) {
    StaticPreview preview{input, output, overwrite, type, width, height, fit, quality};
    if (auto error = preview.prepare()) return *error;

    // Map the open file so ImageIO sees its bytes without an extension hint or a full input copy.
    void* mapped = mmap(nullptr, preview.source.st_size, PROT_READ, MAP_PRIVATE, preview.file.fd, 0);
    if (mapped == MAP_FAILED) return Response::failure(ErrorId::UnreadableInput, "Cannot read the input file.");
    NSData* data = [[NSData alloc] initWithBytesNoCopy:mapped length:preview.source.st_size
                                          deallocator:^(void* address, NSUInteger length) {
                                              munmap(address, length);
                                          }];
    auto images = owned(CGImageSourceCreateWithData((__bridge CFDataRef)data, nullptr));
    const auto identifier = images ? CGImageSourceGetType(images.get()) : nullptr;
    // ImageIO can also rasterize PDFs. Only the document renderer may handle them.
    if (!identifier || CFEqual(identifier, CFSTR("com.adobe.pdf")) || !CGImageSourceGetCount(images.get())) {
        return Response::failure(ErrorId::UnsupportedInput, "The input is not a supported image.");
    }

    NSDictionary* properties = CFBridgingRelease(CGImageSourceCopyPropertiesAtIndex(images.get(), 0, nullptr));
    auto sourceWidth = [properties[(__bridge NSString*)kCGImagePropertyPixelWidth] doubleValue];
    auto sourceHeight = [properties[(__bridge NSString*)kCGImagePropertyPixelHeight] doubleValue];
    const auto orientation = [properties[(__bridge NSString*)kCGImagePropertyOrientation] integerValue];
    if (orientation >= 5 && orientation <= 8) std::swap(sourceWidth, sourceHeight);
    if (!std::isfinite(sourceWidth) || !std::isfinite(sourceHeight) || sourceWidth <= 0 || sourceHeight <= 0) {
        return Response::failure(ErrorId::PreviewFailed, "Cannot determine the source image dimensions.");
    }

    const auto bounds = preview.layout(sourceWidth, sourceHeight, CFEqual(identifier, CFSTR("public.svg-image")));
    NSDictionary* options = @{
        (__bridge NSString*)kCGImageSourceCreateThumbnailFromImageAlways: @YES,
        (__bridge NSString*)kCGImageSourceCreateThumbnailWithTransform: @YES,
        (__bridge NSString*)kCGImageSourceThumbnailMaxPixelSize: @(bounds.decodeSize),
        (__bridge NSString*)kCGImageSourceShouldCacheImmediately: @YES
    };
    auto image = owned(CGImageSourceCreateThumbnailAtIndex(images.get(), 0, (__bridge CFDictionaryRef)options));
    if (interrupted) return Response::failure(ErrorId::Cancelled, "Preview cancelled.");
    if (!image || CGImageSourceGetStatusAtIndex(images.get(), 0) < kCGImageStatusComplete) {
        return Response::failure(ErrorId::PreviewFailed, "Cannot decode the first image frame.");
    }
    images.reset();
    return preview.save(image.get(), bounds);
}

}
