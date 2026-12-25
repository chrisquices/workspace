#include "static-preview.hpp"

#import <Foundation/Foundation.h>

#include <sys/mman.h>

namespace sneakpeek {

Response SneakPeek::run_static_from_image(
    arg_operation<Text> operation, arg_input<Text> input, arg_output<Text> output, arg_overwrite_output<bool> overwrite,
    arg_width<Dimension> width, arg_height<Dimension> height, arg_fit<Text> fit, arg_quality<Integer> quality) {
    StaticPreview preview{input, output, overwrite, operation, width, height, fit, quality,
                          constants_static_from_image::auto_longest_edge};
    if (auto error = preview.prepare()) return *error;

    // Map the open file so ImageIO sees its bytes without an extension hint or a full input copy.
    void* mapped = mmap(nullptr, preview.source.st_size, PROT_READ, MAP_PRIVATE, preview.file.fd, 0);
    if (mapped == MAP_FAILED) return Response::failure(ErrorId::UnreadableInput, "Cannot read the input file.");
    NSData* data = [[NSData alloc] initWithBytesNoCopy:mapped length:preview.source.st_size
                                          deallocator:^(void* address, NSUInteger length) {
                                              munmap(address, length);
                                          }];
    return preview.save_image((__bridge CFDataRef)data, ImageOrigin::File);
}

}
