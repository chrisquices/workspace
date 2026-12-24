#import <Accelerate/Accelerate.h>
#import <CoreImage/CoreImage.h>
#import <Foundation/Foundation.h>
#import <ImageIO/ImageIO.h>
#import <Metal/Metal.h>
#include "io.hpp"
#include "profile.hpp"
#include "tiles.hpp"
#include <arpa/inet.h>
#include <cstring>
#include <fcntl.h>
#include <memory>
#include <sys/stat.h>
#include <zlib.h>

namespace bgone {
namespace {
using std::runtime_error;
using std::string;
using std::string_view;

template<class T> auto owned(T value) {
    return std::unique_ptr<std::remove_pointer_t<T>, decltype(&CFRelease)>(value, CFRelease);
}

off_t fileSize(int fd) {
    struct stat info{};
    if (fstat(fd, &info)) ioError("Inspecting image");
    if (!S_ISREG(info.st_mode)) throw runtime_error("Input must be a readable regular file.");
    if (info.st_size < 12) throw runtime_error("Cannot decode an empty or truncated image.");
    return info.st_size;
}

size_t readAt(void* info, void* buffer, off_t pos, size_t count) {
    int fd = int(reinterpret_cast<intptr_t>(info));
    size_t done = 0;
    while (done < count) {
        auto n = pread(fd, static_cast<char*>(buffer) + done, std::min(count - done, size_t(1 << 20)), pos);
        if (n == -1 && errno == EINTR) continue;
        if (n <= 0) break;
        done += n;
        pos += n;
    }
    return done;
}

void readExact(int fd, void* buffer, off_t pos, size_t size) {
    if (readAt(reinterpret_cast<void*>(intptr_t(fd)), buffer, pos, size) != size)
        throw runtime_error("Reading image failed. Truncated data.");
}

// The provider retains a duplicate of the open file description, never a path.
auto imageSource(int fd, off_t length) {
    static const CGDataProviderDirectCallbacks callbacks{
        0, nullptr, nullptr, readAt, [](void* value) { close(int(reinterpret_cast<intptr_t>(value))); }
    };
    int copy = fcntl(fd, F_DUPFD_CLOEXEC, 3);
    if (copy < 0) ioError("Opening image data provider");
    auto provider = owned(CGDataProviderCreateDirect(reinterpret_cast<void*>(intptr_t(copy)), length, &callbacks));
    if (!provider) {
        close(copy);
        throw runtime_error("Unable to create image data provider.");
    }
    auto source = owned(CGImageSourceCreateWithDataProvider(provider.get(),
        (__bridge CFDictionaryRef)@{(__bridge NSString*)kCGImageSourceShouldCache: @NO}));
    if (!source || !CGImageSourceGetType(source.get()))
        throw runtime_error("Unsupported image codec or damaged input.");
    return source;
}

[[noreturn]] void animated() { throw runtime_error("Animated images are unsupported."); }

uint32_t integer(const char* p, bool little = false) {
    uint32_t n;
    std::memcpy(&n, p, 4);
    return little ? n : ntohl(n);
}

// ImageIO can accept an IDAT payload with a bad checksum. Cover each type
// and payload before trusting the container, including our own staged output.
void verifyChunk(int fd, off_t offset, uint32_t n) {
    uint8_t block[65536];
    uLong crc = crc32(0, nullptr, 0);
    for (size_t left = size_t(n) + 4; left;) {
        checkpoint();
        const auto amount = std::min(left, sizeof(block));
        readExact(fd, block, offset, amount);
        crc = crc32(crc, block, uInt(amount));
        left -= amount;
        offset += amount;
    }
    char expected[4];
    readExact(fd, expected, offset, 4);
    if (crc != integer(expected)) throw runtime_error("Invalid PNG checksum.");
}

// ImageIO can present only the poster image for an animated container.
void checkContainer(int fd, off_t length) {
    char header[12];
    readExact(fd, header, 0, sizeof(header));
    const string_view bytes(header, sizeof(header));
    const bool png = bytes.starts_with("\x89PNG\r\n\x1a\n");
    const bool webp = bytes.starts_with("RIFF") && bytes.substr(8) == "WEBP";
    if (png || webp) {
        if (png) {
            char ihdr[12];
            readExact(fd, ihdr, 12, sizeof(ihdr));
            if (integer(header + 8) != 13 || std::memcmp(ihdr, "IHDR", 4))
                throw runtime_error("Invalid PNG header.");
            (void)Grid(integer(ihdr + 4), integer(ihdr + 8));
        }
        if (webp && integer(header + 4, true) + 8LL != length)
            throw runtime_error("Invalid WebP file size.");
        off_t pos = png ? 8 : 12;
        while (pos < length) {
            checkpoint();
            readExact(fd, header, pos, 8);
            const uint32_t n = integer(header + (png ? 0 : 4), webp);
            const string_view type(header + (png ? 4 : 0), 4);
            const off_t size = png ? 12LL + n : 8LL + n + (n & 1);
            if (size > length - pos) throw runtime_error("Truncated image chunk.");
            if (png) verifyChunk(fd, pos + 4, n);
            if (png && (type == "acTL" || type == "fcTL" || type == "fdAT")) animated();
            if (webp && (type == "ANIM" || type == "ANMF")) animated();
            if (webp && type == "VP8X" && n) {
                uint8_t flags;
                readExact(fd, &flags, pos + 8, 1);
                if (flags & 2) animated();
            }
            pos += size;
            if (png && type == "IEND" && n == 0) return;
        }
        if (png) throw runtime_error("Incomplete PNG image.");
    } else if (bytes.substr(4, 4) == "ftyp") {
        const off_t end = integer(header);
        if (end < 16 || end > length || end % 4) throw runtime_error("Invalid HEIF file type box.");
        for (off_t pos = 8; pos < end; pos += 4) {
            checkpoint();
            if (pos == 12) continue; // minor version
            readExact(fd, header, pos, 4);
            const string_view brand(header, 4);
            if (brand == "msf1" || brand == "hevc" || brand == "hevx" ||
                brand == "hevs" || brand == "hevm" || brand == "avis") animated();
        }
    } else if (bytes.starts_with("\xff\xd8")) {
        readExact(fd, header, length - 2, 2);
        if (std::memcmp(header, "\xff\xd9", 2)) throw runtime_error("Incomplete JPEG image.");
    } else if (bytes.starts_with("GIF8")) {
        readExact(fd, header, length - 1, 1);
        if (*header != ';') throw runtime_error("Incomplete GIF image.");
    }
}

void checkAnimation(NSDictionary* properties) {
    for (NSString* group in @[@"{GIF}", @"{PNG}", @"{WebP}", @"{HEICS}"]) {
        NSDictionary* meta = properties[group];
        // ImageIO synthesizes LoopCount=1 and one clamped frame delay
        // even for ordinary static GIF and WebP files.
        if ((meta[@"LoopCount"] && [meta[@"LoopCount"] intValue] != 1) ||
            [meta[@"FrameInfo"] count] > 1 ||
            [meta[@"DelayTime"] doubleValue] > 0 || [meta[@"UnclampedDelayTime"] doubleValue] > 0)
            animated();
    }
}

NSDictionary* inspect(CGImageSourceRef source) {
    NSString* type = (__bridge NSString*)CGImageSourceGetType(source);
    if ([type isEqualToString:@"public.heics"]) animated();
    if (![@[@"public.jpeg", @"public.png", @"public.heic", @"public.heif",
            @"org.webmproject.webp", @"public.tiff", @"com.compuserve.gif"] containsObject:type])
        throw runtime_error("Unsupported image format. Use a single JPEG, PNG, HEIC, HEIF, WebP, TIFF or GIF.");
    const size_t count = CGImageSourceGetCount(source);
    if (!count) throw runtime_error("Unable to decode image header.");
    if (count != 1) {
        if ([type isEqualToString:@"public.tiff"]) throw runtime_error("Multi-page TIFF is unsupported.");
        animated();
    }
    NSDictionary* global = CFBridgingRelease(CGImageSourceCopyProperties(source, nullptr));
    NSDictionary* frame = CFBridgingRelease(CGImageSourceCopyPropertiesAtIndex(source, 0, nullptr));
    if (!frame) throw runtime_error("Missing image properties.");
    checkAnimation(global);
    checkAnimation(frame);
    NSString* model = frame[(__bridge NSString*)kCGImagePropertyColorModel];
    if (model && ![model isEqual:(__bridge NSString*)kCGImagePropertyColorModelRGB] &&
        ![model isEqual:(__bridge NSString*)kCGImagePropertyColorModelGray])
        throw runtime_error("Unsupported color model. Use RGB or grayscale.");
    return frame;
}

auto raster(CGImageSourceRef source, Grid grid) {
    auto cg = owned(CGImageSourceCreateImageAtIndex(source, 0, (__bridge CFDictionaryRef)@{
        (__bridge NSString*)kCGImageSourceShouldCacheImmediately: @YES,
        (__bridge NSString*)kCGImageSourceDecodeRequest: (__bridge NSString*)kCGImageSourceDecodeToSDR
    }));
    if (!cg || CGImageSourceGetStatusAtIndex(source, 0) != kCGImageStatusComplete ||
        CGImageSourceGetStatus(source) != kCGImageStatusComplete ||
        CGImageGetWidth(cg.get()) != size_t(grid.width) || CGImageGetHeight(cg.get()) != size_t(grid.height))
        throw runtime_error("Image decode failed. Incomplete, invalid or unsupported image data.");
    return cg;
}

Pixels render(CIContext* context, CIImage* image, Grid grid, CGColorSpaceRef space) {
    Pixels result(grid.count());
    auto target = [[CIRenderDestination alloc] initWithBitmapData:result.data()
        width:grid.width height:grid.height bytesPerRow:size_t(grid.width) * 4 format:kCIFormatRGBA8];
    target.flipped = YES; // Store the upper-left pixel first.
    target.dithered = NO;
    target.alphaMode = CIRenderDestinationAlphaUnpremultiplied;
    target.colorSpace = space;
    NSError* error = nil;
    auto task = [context startTaskToRender:image toDestination:target error:&error];
    if (!task || ![task waitUntilCompletedAndReturnError:&error])
        throw runtime_error(string("Image rasterization failed. ") +
                            (error.localizedDescription.UTF8String ?: "Core Image render error."));
    return result;
}

// A software CIContext may itself be unavailable on a headless Mac. vImage
// converts the original CGImage into the same straight sRGB grid without Metal.
Image cpuImage(CGImageRef cg, CGColorSpaceRef space, Grid stored, Grid grid, int exif, Mode mode) {
    Pixels raw(stored.count());
    vImage_Buffer buffer{raw.data(), size_t(stored.height), size_t(stored.width), size_t(stored.width) * 4};
    vImage_CGImageFormat format{8, 32, space,
        CGBitmapInfo(kCGImageAlphaLast) | kCGBitmapByteOrder32Big, 0, nullptr, kCGRenderingIntentDefault};
    auto status = vImageBuffer_InitWithCGImage(&buffer, &format, nullptr, cg, kvImageNoAllocate);
    if (status != kvImageNoError)
        throw runtime_error("CPU color conversion failed (vImage " + std::to_string(status) + ").");
    Image image{grid, {}, {}};
    if (exif == 1) {
        image.pixels = std::move(raw);
    } else {
        image.pixels.resize(grid.count());
        for (int y = 0; y < grid.height; ++y) for (int x = 0; x < grid.width; ++x) {
            int u = exif >= 5 ? y : x, v = exif >= 5 ? x : y;
            if (exif == 2 || exif == 3 || exif == 7 || exif == 8) u = stored.width - 1 - u;
            if (exif == 3 || exif == 4 || exif == 6 || exif == 7) v = stored.height - 1 - v;
            image.pixels[grid.index(x, y)] = raw[stored.index(u, v)];
        }
    }
    for (auto& p : image.pixels) if (!p[3]) p = {};
    mark("CPU raster");
    if (!tiles::needsResize(grid, mode)) return image;
    image.resized.resize(tiles::area);
    for (int y = 0; y < tiles::side; ++y) for (int x = 0; x < tiles::side; ++x) {
        const double u = (x + .5) * grid.width / tiles::side - .5;
        const double v = (y + .5) * grid.height / tiles::side - .5;
        const int left = int(std::floor(u)), top = int(std::floor(v));
        Pixel& pixel = image.resized[y * tiles::side + x];
        for (int c = 0; c < 3; ++c) {
            auto row = [&](int j) {
                return std::lerp(double(image.pixels[grid.edge(left, j)][c]),
                                 double(image.pixels[grid.edge(left + 1, j)][c]), u - left);
            };
            pixel[c] = uint8_t(std::lround(std::lerp(row(top), row(top + 1), v - top)));
        }
        pixel[3] = 255;
    }
    return image;
}
} // namespace

Image decode(const string& path, Mode mode) {
    @autoreleasepool {
        File input(open(path.c_str(), O_RDONLY | O_NONBLOCK | O_NOCTTY | O_CLOEXEC), "Opening input");
        const auto length = fileSize(input.get());
        checkContainer(input.get(), length);
        auto source = imageSource(input.get(), length);
        auto frame = inspect(source.get());
        Grid stored([frame[(__bridge NSString*)kCGImagePropertyPixelWidth] longLongValue],
                    [frame[(__bridge NSString*)kCGImagePropertyPixelHeight] longLongValue]);
        NSNumber* exif = frame[(__bridge NSString*)kCGImagePropertyOrientation];
        int orientation = exif ? exif.intValue : 1;
        if (orientation < 1 || orientation > 8) throw runtime_error("Invalid image orientation.");
        const Grid grid = orientation >= 5 ? Grid(stored.height, stored.width) : stored;
        const int axis = std::max(grid.width, grid.height);
        if (axis > 65535) throw runtime_error("Image exceeds the 65,535-pixel decode axis limit.");
        checkpoint();
        auto cg = raster(source.get(), stored);
        auto space = owned(CGColorSpaceCreateWithName(kCGColorSpaceSRGB));
        if (!space) throw runtime_error("Cannot create sRGB color space.");
        id<MTLDevice> device = nil;
#ifndef BGONE_CPU_TEST
        if (axis <= 16384) device = MTLCreateSystemDefaultDevice();
#endif
        if (!device) {
            std::fprintf(stderr, "Metal unavailable for this raster, using CPU decode.\n");
            return cpuImage(cg.get(), space.get(), stored, grid, orientation, mode);
        }
        NSDictionary* options = @{kCIContextWorkingColorSpace: (__bridge id)space.get(),
                                  kCIContextCacheIntermediates: @NO};
        CIContext* context = [CIContext contextWithMTLDevice:device options:options];
        if (!context) {
            std::fprintf(stderr, "Unable to create Metal context, using CPU decode.\n");
            return cpuImage(cg.get(), space.get(), stored, grid, orientation, mode);
        }
        NSDictionary* color = nil;
        if (!frame[(__bridge NSString*)kCGImagePropertyProfileName] &&
            CGColorSpaceGetModel(CGImageGetColorSpace(cg.get())) == kCGColorSpaceModelRGB)
            color = @{kCIImageColorSpace: (__bridge id)space.get()};
        CIImage* upright = [[CIImage imageWithCGImage:cg.get() options:color]
                            imageByApplyingOrientation:orientation];
        if (!CGRectEqualToRect(upright.extent, CGRectMake(0, 0, grid.width, grid.height)))
            throw runtime_error("Invalid oriented image extent.");
        Image image{grid, render(context, upright, grid, space.get()), {}};
        for (auto& p : image.pixels) if (!p[3]) p = {};
        mark("Metal raster");
        if (tiles::needsResize(grid, mode)) {
            // Make the straight RGB opaque for sampling without changing source
            // coverage. This also works on SDKs predating the RGBX pixel format.
            NSData* bytes = [NSData dataWithBytesNoCopy:image.pixels.data()
                                length:grid.count() * sizeof(Pixel) freeWhenDone:NO];
            CIImage* rgb = [CIImage imageWithBitmapData:bytes bytesPerRow:size_t(grid.width) * 4
                           size:upright.extent.size format:kCIFormatRGBA8 colorSpace:space.get()];
            rgb = [rgb imageBySettingAlphaOneInExtent:rgb.extent];
            const auto scale = CGAffineTransformMakeScale(double(tiles::side) / grid.width,
                                                         double(tiles::side) / grid.height);
            CIImage* scaled = [[[rgb imageByClampingToExtent] imageBySamplingLinear]
                                imageByApplyingTransform:scale highQualityDownsample:NO];
            image.resized = render(context, scaled, {tiles::side, tiles::side}, space.get());
        }
        return image;
    }
}

void verifyPNG(int fd, Grid grid) {
    @autoreleasepool {
        const auto length = fileSize(fd);
        char header[26];
        readExact(fd, header, 0, sizeof(header));
        if (std::memcmp(header, "\x89PNG\r\n\x1a\n\0\0\0\rIHDR", 16) ||
            integer(header + 16) != unsigned(grid.width) || integer(header + 20) != unsigned(grid.height) ||
            header[24] != 8 || header[25] != 6)
            throw runtime_error("PNG verification failed. Invalid RGBA header.");
        checkContainer(fd, length);
        auto source = imageSource(fd, length);
        auto frame = inspect(source.get());
        if (![frame[(__bridge NSString*)kCGImagePropertyHasAlpha] boolValue] ||
            [frame[(__bridge NSString*)kCGImagePropertyOrientation] intValue] > 1)
            throw runtime_error("PNG verification failed. Invalid alpha or orientation.");
        auto cg = raster(source.get(), grid);
        auto data = owned(CGDataProviderCopyData(CGImageGetDataProvider(cg.get())));
        if (!data || size_t(CFDataGetLength(data.get())) < grid.count() * sizeof(Pixel))
            throw runtime_error("PNG verification failed. Cannot decode all pixels.");
    }
}

} // namespace bgone
