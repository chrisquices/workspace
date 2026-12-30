#pragma once
#import <Foundation/Foundation.h>
#include "shared.hpp"

namespace hearsay {
// The macOS C API opens ONNX networks by path. Keep them in a private
// directory only during construction, including on a failed configuration.
struct Networks {
    std::string directory = std::string(NSTemporaryDirectory().fileSystemRepresentation) + "/hearsay.asr.XXXXXXXX";

    Networks() {
        if (!mkdtemp(directory.data())) throw std::runtime_error("Cannot stage audio models");
    }
    ~Networks() {
        [NSFileManager.defaultManager removeItemAtPath:@(directory.c_str()) error:nil];
    }
    std::string write(const char* file, Bytes bytes) const {
        auto path = directory + "/" + file;
        NSData *data = [NSData dataWithBytesNoCopy:const_cast<std::byte*>(bytes.data())
                                           length:bytes.size() freeWhenDone:NO];
        if (bytes.empty() || ![data writeToFile:@(path.c_str()) options:NSDataWritingWithoutOverwriting error:nil])
            throw std::runtime_error("Cannot write audio model " + std::string(file));
        return path;
    }
};
} // namespace

