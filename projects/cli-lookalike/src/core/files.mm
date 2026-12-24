#import <Foundation/Foundation.h>
#import <ImageIO/ImageIO.h>
#import <UniformTypeIdentifiers/UniformTypeIdentifiers.h>
#import <Vision/Vision.h>
#import <PDFKit/PDFKit.h>
#include "diff.hpp"
#include <miniz.h>
#include <libxml/xmlreader.h>
#include <libxml/HTMLparser.h>
#include <libxml/tree.h>

namespace look {
template <class T> static auto own(T p) {
    return unique_ptr<remove_pointer_t<T>, void (*)(T)>(p, [](T x) { CFRelease(x); });
}
Vec pixels(const uint8_t *p, int stride, int count) {
    Vec input(3 * count);
    constexpr float mean[] = {.485f, .456f, .406f}, sd[] = {.229f, .224f, .225f};
    for (int i = 0; i < count; i++)
        for (int c = 0; c < 3; c++)
            input[c * count + i] = (p[i * stride + c] / 255.f - mean[c]) / sd[c];
    return input;
}
static Bytes raster(CGImageRef image, size_t w, size_t h, bool white) {
    Bytes rgba(w * h * 4, white ? 255 : 0);
    auto space = own(CGColorSpaceCreateWithName(kCGColorSpaceSRGB));
    auto ctx = own(
        CGBitmapContextCreate(rgba.data(), w, h, 8, w * 4, space.get(),
                              uint32_t(kCGImageAlphaPremultipliedLast) | uint32_t(kCGBitmapByteOrder32Big)));
    if (!ctx)
        throw runtime_error("Image exceeds available memory");
    CGContextSetInterpolationQuality(ctx.get(), kCGInterpolationHigh);
    CGContextDrawImage(ctx.get(), CGRectMake(0, 0, w, h), image);
    return rgba;
}
size_t nameLength(const string &name) {
    @autoreleasepool {
        NSString *s = @(name.c_str());
        __block size_t length = 0;
        [s enumerateSubstringsInRange:NSMakeRange(0, s.length)
                              options:NSStringEnumerationByComposedCharacterSequences |
                                      NSStringEnumerationSubstringNotRequired
                           usingBlock:^(NSString *, NSRange, NSRange, BOOL *) {
                             ++length;
                           }];
        return length;
    }
}

static Json property(id value) {
    if ([value isKindOfClass:NSDictionary.class]) {
        Json result = Json::object();
        for (NSString *key in value)
            result[key.UTF8String] = property(value[key]);
        return result;
    }
    if ([value isKindOfClass:NSArray.class]) {
        Json result = Json::array();
        for (id item in value)
            result.push_back(property(item));
        return result;
    }
    if ([value isKindOfClass:NSNumber.class]) {
        if (CFGetTypeID((__bridge CFTypeRef)value) == CFBooleanGetTypeID())
            return bool([value boolValue]);
        if (CFNumberIsFloatType((__bridge CFNumberRef)value))
            return [value doubleValue];
        return [value longLongValue];
    }
    if ([value isKindOfClass:NSData.class]) {
        NSData *data = value;
        Digest hash;
        hash.add(data.bytes, data.length);
        return Json{{"bytes", data.length}, {"blake3", hash.finish()}};
    }
    NSString *s = [value description];
    return string(s.UTF8String, [s lengthOfBytesUsingEncoding:NSUTF8StringEncoding]);
}
static string imageFormat(NSString *type) {
    if ([type isEqual:@"public.jpeg"])
        return "JPEG";
    if ([type isEqual:@"public.tiff"])
        return "TIFF";
    NSString *ext = [UTType typeWithIdentifier:type].preferredFilenameExtension;
    return (ext ?: [type componentsSeparatedByString:@"."].lastObject).uppercaseString.UTF8String;
}

static Vec readImage(const fs::path &path, Record *record, Image *detail) {
    @autoreleasepool {
        NSURL *url = [NSURL fileURLWithPath:@(path.c_str())];
        auto src = own(CGImageSourceCreateWithURL((__bridge CFURLRef)url, nullptr));
        if (!src || CGImageSourceGetCount(src.get()) != 1)
            return {};
        auto type = CGImageSourceGetType(src.get());
        if (!type || CFEqual(type, CFSTR("com.adobe.pdf")))
            return {};
        NSDictionary *meta = CFBridgingRelease(CGImageSourceCopyPropertiesAtIndex(src.get(), 0, nullptr));
        size_t w = [meta[(id)kCGImagePropertyPixelWidth] unsignedLongLongValue];
        size_t h = [meta[(id)kCGImagePropertyPixelHeight] unsignedLongLongValue];
        if (!w || !h || w > 100000000 / h)
            throw runtime_error("Invalid dimensions or image exceeds 100 megapixels");
        NSDictionary *options = @{
            (id)kCGImageSourceCreateThumbnailFromImageAlways : @YES,
            (id)kCGImageSourceCreateThumbnailWithTransform : @YES,
            (id)kCGImageSourceThumbnailMaxPixelSize : @(max(w, h))
        };
        auto img = own(CGImageSourceCreateThumbnailAtIndex(src.get(), 0, (__bridge CFDictionaryRef)options));
        if (!img)
            throw runtime_error("Image decoding failed");
        if (detail) {
            detail->format = imageFormat((__bridge NSString *)type);
            detail->depth = [meta[(id)kCGImagePropertyDepth] intValue];
            NSString *profile = meta[(id)kCGImagePropertyProfileName];
            if (profile)
                detail->profile = profile.UTF8String;
            detail->originalWidth = int(CGImageGetWidth(img.get()));
            detail->originalHeight = int(CGImageGetHeight(img.get()));
            double scale = min(1., 1600. / max(detail->originalWidth, detail->originalHeight));
            detail->width = max(1, int(round(scale * detail->originalWidth)));
            detail->height = max(1, int(round(scale * detail->originalHeight)));
            detail->rgba = raster(img.get(), detail->width, detail->height, false);
            // Preserve the source namespace so EXIF and TIFF keys never collide.
            for (NSString *key in meta) {
                if ([key hasPrefix:@"{"] && [key hasSuffix:@"}"]) {
                    NSString *ns = [key substringWithRange:NSMakeRange(1, key.length - 2)];
                    detail->metadata[ns.UTF8String] = property(meta[key]);
                } else if ([key isEqual:@"Orientation"]) {
                    detail->metadata["Orientation"] = property(meta[key]);
                }
            }
            return {};
        }
        if (record && [meta[(id)kCGImagePropertyDepth] intValue] <= 8 &&
            CGImageGetBitsPerComponent(img.get()) <= 8) {
            w = CGImageGetWidth(img.get());
            h = CGImageGetHeight(img.get());
            auto rgba = raster(img.get(), w, h, false);
            Digest hash;
            hash.add(&w, sizeof(w));
            hash.add(&h, sizeof(h));
            hash.add(rgba.data(), rgba.size());
            record->decoded = hash.finish();
        }
        auto thumb = raster(img.get(), side, side, true);
        auto input = pixels(thumb.data(), 4);
        if (record)
            record->thumbnail = move(thumb);
        return input;
    }
}

Vec picture(const fs::path &path, Record *record) {
    return readImage(path, record, nullptr);
}
Image diffImage(const fs::path &path) {
    Image out;
    readImage(path, nullptr, &out);
    if (out.rgba.empty())
        throw runtime_error("Image unavailable for comparison");
    return out;
}

static uint64_t mix(uint64_t v) {
    v = (v ^ (v >> 30)) * 0xbf58476d1ce4e5b9ULL;
    v = (v ^ (v >> 27)) * 0x94d049bb133111ebULL;
    return v ^ (v >> 31);
}
static void fingerprint(Record &r, NSString *str) {
    NSString *plain = str.precomposedStringWithCanonicalMapping;
    const char *text = plain.UTF8String;
    if (!text || !*text)
        return;
    string_view raw(text);
    if (r.kind == "text") {
        Digest h;
        h.add(text, raw.size());
        r.decoded = h.finish();
    }
    // Preserve punctuation, digits and order. Keep the lowest hashes for very large files.
    map<uint64_t, uint32_t> counts;
    uint64_t rolling = 0;
    size_t length = 0;
    auto add = [&] {
        auto key = mix(rolling);
        if (counts.size() < 65536 || key <= counts.rbegin()->first) {
            ++counts[key];
            if (counts.size() > 65536)
                counts.erase(prev(counts.end()));
        }
    };
    for (unsigned char c : raw) {
        if (c <= 32)
            continue;
        rolling = (rolling << 8) | uint64_t(c >= 'A' && c <= 'Z' ? c + 32 : c);
        if (++length >= 8)
            add();
    }
    if (length == 0)
        return;
    if (length < 8)
        add();
    r.terms.assign(counts.begin(), counts.end());
    r.sketch.assign(128, UINT64_MAX);
    for (auto [key, _] : counts)
        for (size_t i = 0; i < 128; i++)
            r.sketch[i] = min(r.sketch[i], mix(key + i));
}

static void append(NSMutableString *dest, NSString *text) {
    if (text.length + dest.length > 16000000)
        throw runtime_error("Document exceeds text budget");
    if (text.length) {
        [dest appendString:text];
        [dest appendString:@"\n"];
    }
}
static NSString *ocr(CGImageRef image) {
    auto request = [[VNRecognizeTextRequest alloc] init];
    request.recognitionLevel = VNRequestTextRecognitionLevelAccurate;
    request.automaticallyDetectsLanguage = YES;
    auto handler = [[VNImageRequestHandler alloc] initWithCGImage:image options:@{}];
    NSError *err = nil;
    if (![handler performRequests:@[ request ] error:&err])
        throw runtime_error("Vision OCR failed");
    NSMutableString *text = [NSMutableString string];
    for (VNRecognizedTextObservation *line in request.results)
        append(text, [line topCandidates:1].firstObject.string);
    return text;
}
static void pdf(NSString *path, NSMutableString *text) {
    PDFDocument *doc = [[PDFDocument alloc] initWithURL:[NSURL fileURLWithPath:path]];
    if (!doc || doc.isLocked)
        throw runtime_error("Unreadable or password-protected PDF");
    for (NSUInteger i = 0; i < doc.pageCount; i++)
        @autoreleasepool {
            PDFPage *page = [doc pageAtIndex:i];
            NSString *content =
                [page.string stringByTrimmingCharactersInSet:NSCharacterSet.whitespaceAndNewlineCharacterSet];
            if (content.length) {
                append(text, content);
                continue;
            }
            auto img = [page thumbnailOfSize:NSMakeSize(1800, 1800) forBox:kPDFDisplayBoxCropBox];
            auto cg = [img CGImageForProposedRect:nullptr context:nil hints:nil];
            if (!cg)
                throw runtime_error("Could not render PDF for OCR");
            append(text, ocr(cg));
        }
}

static void markup(const char *data, int len, bool html, NSMutableString *out) {
    if (html) {
        auto *doc = htmlReadMemory(data, len, nullptr, "UTF-8",
                                   HTML_PARSE_NONET | HTML_PARSE_NOERROR | HTML_PARSE_NOWARNING);
        if (!doc)
            return;
        unique_ptr<xmlDoc, decltype(&xmlFreeDoc)> guard(doc, xmlFreeDoc);
        auto *raw = xmlNodeGetContent(xmlDocGetRootElement(doc));
        if (raw) {
            NSString *text = [NSString stringWithUTF8String:(const char *)raw];
            xmlFree(raw);
            append(out, text);
        }
        return;
    }
    auto reader = xmlReaderForMemory(data, len, nullptr, nullptr,
                                     XML_PARSE_NONET | XML_PARSE_NOERROR | XML_PARSE_NOWARNING);
    if (!reader)
        throw runtime_error("Malformed XML");
    unique_ptr<xmlTextReader, decltype(&xmlFreeTextReader)> guard(reader, xmlFreeTextReader);
    int rc;
    while ((rc = xmlTextReaderRead(reader)) == 1) {
        int type = xmlTextReaderNodeType(reader);
        if (type == XML_READER_TYPE_DOCUMENT_TYPE)
            throw runtime_error("Unsupported XML document type");
        if (type == XML_READER_TYPE_TEXT || type == XML_READER_TYPE_CDATA) {
            const char *value = (const char *)xmlTextReaderConstValue(reader);
            if (value)
                append(out, [NSString stringWithUTF8String:value]);
        }
    }
    if (rc < 0)
        throw runtime_error("Malformed XML");
}
static void office(const string &path, NSMutableString *text, bool epub) {
    mz_zip_archive z{};
    if (!mz_zip_reader_init_file(&z, path.c_str(), 0))
        throw runtime_error("Unreadable office archive");
    unique_ptr<mz_zip_archive, decltype(&mz_zip_reader_end)> guard(&z, mz_zip_reader_end);
    size_t budget = 64000000;
    for (unsigned i = 0; i < mz_zip_reader_get_num_files(&z); i++)
        @autoreleasepool {
            mz_zip_archive_file_stat st{};
            if (!mz_zip_reader_file_stat(&z, i, &st))
                throw runtime_error("Unreadable archive entry");
            string n = st.m_filename;
            if (epub ? !(n.ends_with(".xhtml") || n.ends_with(".html") || n.ends_with(".htm"))
                     : !(n == "content.xml" || n == "word/document.xml" || n == "xl/sharedStrings.xml" ||
                         ((n.starts_with("xl/worksheets/sheet") || n.starts_with("ppt/slides/slide")) &&
                          n.ends_with(".xml"))))
                continue;
            if (st.m_uncomp_size > budget)
                throw runtime_error("Expanded document too large");
            budget -= st.m_uncomp_size;
            Bytes buf(st.m_uncomp_size);
            if (!mz_zip_reader_extract_to_mem(&z, i, buf.data(), buf.size(), 0))
                throw runtime_error("Archive decoding failed");
            markup((const char *)buf.data(), int(buf.size()), epub, text);
        }
}
bool document(Record &r) {
    NSString *path = @(r.source.c_str());
    string ext = path.pathExtension.lowercaseString.UTF8String;
    static const set<string> archive = {"docx", "pptx", "xlsx", "odt", "ods", "odp", "epub"};
    static const set<string> textual = {
        "txt",  "md",  "csv", "tsv", "log", "json", "jsonl", "xml",  "html", "htm",   "css", "js",  "ts",
        "jsx",  "tsx", "vue", "c",   "cpp", "h",    "hpp",   "m",    "mm",   "swift", "py",  "php", "rs",
        "java", "go",  "rb",  "sh",  "sql", "yaml", "yml",   "toml", "ini",  "tex",   "srt", "vtt"};
    NSMutableString *content = [NSMutableString string];
    if (ext == "pdf")
        pdf(path, content);
    else if (archive.contains(ext))
        office(r.source, content, ext == "epub");
    else if (textual.contains(ext)) {
        if (r.size > 32000000)
            throw runtime_error("Text exceeds 32 MB");
        NSData *data = [NSData dataWithContentsOfFile:path];
        const auto *p = (const uint8_t *)data.bytes;
        bool wide = data.length >= 2 && ((p[0] == 255 && p[1] == 254) || (p[0] == 254 && p[1] == 255));
        NSString *s = [[NSString alloc] initWithData:data
                                            encoding:wide ? NSUTF16StringEncoding : NSUTF8StringEncoding];
        if (!s || [s rangeOfString:@"\0"].location != NSNotFound)
            throw runtime_error("Invalid text encoding");
        if (ext == "html" || ext == "htm")
            markup(s.UTF8String, int(strlen(s.UTF8String)), true, content);
        else {
            r.kind = "text";
            fingerprint(r, s);
            return true;
        }
    } else
        return false;
    r.kind = "document";
    fingerprint(r, content);
    if (r.terms.empty())
        r.warning = "No extractable document text";
    return true;
}

Record extract(const Job &job, Engine &engine, bool detailed) {
    @autoreleasepool {
        Record r;
        r.id = job.id;
        r.source = job.path.string();
        if (!fs::is_regular_file(job.path))
            throw runtime_error("Not a regular file");
        auto modified = fs::last_write_time(job.path);
        r.size = fs::file_size(job.path);
        r.hash = fileHash(job.path);
        try {
            if (r.size && !document(r)) {
                auto input = picture(job.path, &r);
                if (!input.empty()) {
                    r.kind = "image";
                    r.frames.push_back({0, engine.run("descriptor", input)});
                } else if (!media(r, engine, detailed)) {
                    NSString *ext = [@(r.source.c_str()) pathExtension].lowercaseString;
                    if ([@[
                            @"jpeg", @"png", @"jpg", @"webp", @"bmp", @"tiff", @"gif", @"mp4", @"mkv", @"mov",
                            @"webm", @"mp3", @"wav", @"flac", @"m4a", @"heic", @"avif"
                        ] containsObject:ext])
                        r.warning = "Could not decode media. Only byte identity is available.";
                }
            }
        } catch (const bad_alloc &) {
            throw;
        } catch (const exception &e) {
            engine.release();
            r.details.reset();
            r.kind = "binary";
            r.decoded.clear();
            r.audioHash.clear();
            r.duration = 0;
            r.frames.clear();
            r.thumbnail.clear();
            r.audio.clear();
            r.terms.clear();
            r.sketch.clear();
            r.wave.clear();
            r.warning = e.what();
        }
        if (fs::last_write_time(job.path) != modified || fs::file_size(job.path) != r.size)
            throw runtime_error("File changed during extraction");
        for (auto *samples : {&r.frames, &r.audio})
            for (auto &sample : *samples)
                for (float &x : sample.v)
                    x = static_cast<__fp16>(x);
        return r;
    }
}
} // namespace look
