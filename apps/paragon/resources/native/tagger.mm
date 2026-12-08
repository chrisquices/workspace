#import <Foundation/Foundation.h>
#import <CoreGraphics/CoreGraphics.h>
#import <ImageIO/ImageIO.h>
#include <onnxruntime_cxx_api.h>
#include "tagger-worker.h"

#include <algorithm>
#include <array>
#include <cmath>
#include <iomanip>
#include <iostream>
#include <memory>
#include <numeric>
#include <stdexcept>
#include <string_view>
#include <type_traits>
#include <vector>

static NSString* path(NSString* root, NSString* relative) {
    return [root stringByAppendingPathComponent:relative];
}

static NSDictionary* readJSON(NSString* filename) {
    NSData* bytes = [NSData dataWithContentsOfFile:filename];
    id document = bytes ? [NSJSONSerialization JSONObjectWithData:bytes options:0 error:nil] : nil;
    if (![document isKindOfClass:NSDictionary.class]) throw std::runtime_error("Cannot read model configuration");
    return document;
}

static CGImageRef openImage(NSString* filename) {
    CGImageSourceRef source = CGImageSourceCreateWithURL((__bridge CFURLRef)[NSURL fileURLWithPath:filename], nullptr);
    if (!source) throw std::runtime_error("Cannot open image");
    NSDictionary* options = @{
        (__bridge NSString*)kCGImageSourceCreateThumbnailFromImageAlways: @YES,
        (__bridge NSString*)kCGImageSourceCreateThumbnailWithTransform: @YES,
        (__bridge NSString*)kCGImageSourceThumbnailMaxPixelSize: @2048,
    };
    CGImageRef image = CGImageSourceCreateThumbnailAtIndex(source, 0, (__bridge CFDictionaryRef)options);
    CFRelease(source);
    if (!image) throw std::runtime_error("Cannot decode image");
    return image;
}

static std::vector<uint8_t> pixels(CGImageRef image, int edge, bool crop, bool blackPadding) {
    std::vector<uint8_t> data(edge * edge * 4);
    auto colors = CGColorSpaceCreateWithName(kCGColorSpaceSRGB);
    auto canvas = CGBitmapContextCreate(data.data(), edge, edge, 8, edge * 4, colors,
        static_cast<CGBitmapInfo>(kCGImageAlphaPremultipliedLast) | kCGBitmapByteOrder32Big);
    CGColorSpaceRelease(colors);
    if (!canvas) throw std::runtime_error("Cannot allocate image buffer");
    const double width = CGImageGetWidth(image), height = CGImageGetHeight(image);
    const double scale = edge / (crop ? std::min(width, height) : std::max(width, height));
    const double resizedWidth = std::floor(width * scale), resizedHeight = std::floor(height * scale);
    const CGRect imageRect = CGRectMake(std::floor((edge - resizedWidth) / 2), std::ceil((edge - resizedHeight) / 2), resizedWidth, resizedHeight);
    CGContextSetRGBFillColor(canvas, 1, 1, 1, 1);
    CGContextFillRect(canvas, CGRectMake(0, 0, edge, edge));
    if (blackPadding) {
        CGContextSetRGBFillColor(canvas, 0, 0, 0, 1);
        CGContextFillRect(canvas, CGRectMake(0, 0, edge, edge));
        CGContextSetRGBFillColor(canvas, 1, 1, 1, 1);
        CGContextFillRect(canvas, imageRect);
    }
    CGContextSetInterpolationQuality(canvas, blackPadding ? kCGInterpolationLow : kCGInterpolationHigh);
    CGContextDrawImage(canvas, imageRect, image);
    CGContextRelease(canvas);
    return data;
}

template<typename T, std::size_t N>
static std::vector<float> infer(Ort::Session& session, std::vector<T>& input, const std::array<int64_t, N>& shape) {
    const auto memory = Ort::MemoryInfo::CreateCpu(OrtArenaAllocator, OrtMemTypeDefault);
    const auto allocator = Ort::AllocatorWithDefaultOptions{};
    const auto in = session.GetInputNameAllocated(0, allocator);
    const auto out = session.GetOutputNameAllocated(0, allocator);
    const char* inputName = in.get();
    const char* outputName = out.get();
    auto value = Ort::Value::CreateTensor<T>(memory, input.data(), input.size(), shape.data(), shape.size());
    auto results = session.Run(Ort::RunOptions{nullptr}, &inputName, &value, 1, &outputName, 1);
    const auto count = results.at(0).GetTensorTypeAndShapeInfo().GetElementCount();
    const float* values = results[0].template GetTensorData<float>();
    if (!std::all_of(values, values + count, [](float score) { return std::isfinite(score); })) {
        throw std::runtime_error("Model scores must be finite");
    }
    return {values, values + count};
}

class ModelSessions {
    Ort::Env env{ORT_LOGGING_LEVEL_ERROR, "tagger"};
    Ort::SessionOptions options;

public:
    Ort::Session wd{nullptr};
    Ort::Session pixai{nullptr};
    Ort::Session vision{nullptr};
    Ort::Session text{nullptr};

    ModelSessions() {
        env.DisableTelemetryEvents();
        options.SetIntraOpNumThreads(4);
    }

    Ort::Session& load(Ort::Session& session, NSString* models, NSString* file) {
        if (!session) session = Ort::Session(env, path(models, file).fileSystemRepresentation, options);
        return session;
    }
};

static void record(NSMutableArray* results, NSString* name, NSString* category) {
    [results addObject:@{@"name": name, @"category": category}];
}

static NSString* csvField(NSString* line, NSUInteger& offset) {
    NSMutableString* field = [NSMutableString string];
    const bool quoted = offset < line.length && [line characterAtIndex:offset] == '"';
    if (quoted) ++offset;
    while (offset < line.length) {
        const auto c = [line characterAtIndex:offset++];
        if (quoted && c == '"') {
            if (offset < line.length && [line characterAtIndex:offset] == '"') {
                ++offset;
            } else {
                if (offset < line.length && [line characterAtIndex:offset] == ',') ++offset;
                break;
            }
        } else if (!quoted && c == ',') {
            break;
        }
        [field appendFormat:@"%C", c];
    }
    return field;
}

static void addCandidates(NSDictionary<NSString*, NSNumber*>* scores, NSMutableOrderedSet* candidates) {
    NSArray* ranked = [scores keysSortedByValueUsingComparator:^NSComparisonResult(NSNumber* a, NSNumber* b) {
        return [b compare:a];
    }];
    [candidates addObjectsFromArray:[ranked subarrayWithRange:NSMakeRange(0, std::min<NSUInteger>(40, ranked.count))]];
}

static void wdTags(ModelSessions& sessions, NSString* models, CGImageRef image, NSMutableArray* results, NSMutableOrderedSet* candidates) {
    auto& session = sessions.load(sessions.wd, models, @"wd-tagger/model.onnx");
    constexpr int edge = 448;
    const auto rgba = pixels(image, edge, false, false);
    std::vector<float> input(edge * edge * 3);
    for (std::size_t i = 0; i < edge * edge; ++i) {
        for (std::size_t channel = 0; channel < 3; ++channel) input[3 * i + channel] = rgba[4 * i + 2 - channel];
    }
    const auto scores = infer(session, input, std::array<int64_t, 4>{1, edge, edge, 3});
    NSString* csv = [NSString stringWithContentsOfFile:path(models, @"wd-tagger/selected_tags.csv") encoding:NSUTF8StringEncoding error:nil];
    NSArray* rows = [csv componentsSeparatedByCharactersInSet:NSCharacterSet.newlineCharacterSet];
    NSMutableDictionary* scoresByName = [NSMutableDictionary dictionary];
    std::size_t index = 0;
    for (NSUInteger row = 1; row < rows.count; ++row) {
        NSString* line = rows[row];
        if (line.length == 0) continue;
        NSUInteger offset = 0;
        csvField(line, offset);
        NSString* name = csvField(line, offset);
        NSString* category = csvField(line, offset);
        const auto score = scores.at(index++);
        if ([category isEqualToString:@"0"]) {
            scoresByName[name] = @(score);
            if (score >= .50) record(results, name, @"general");
        } else if ([category isEqualToString:@"4"] && score >= .85) {
            record(results, name, @"character");
        }
    }
    if (index != scores.size()) throw std::runtime_error("WD Tagger vocabulary does not match the model");
    addCandidates(scoresByName, candidates);
}

static void pixaiTags(ModelSessions& sessions, NSString* models, CGImageRef image, NSMutableArray* results, NSMutableOrderedSet* candidates) {
    auto& session = sessions.load(sessions.pixai, models, @"pixai-tagger/model.onnx");
    constexpr int edge = 1008;
    constexpr std::size_t area = edge * edge;
    const auto rgba = pixels(image, edge, false, true);
    std::vector<float> input(area * 3);
    for (std::size_t c = 0; c < 3; ++c) {
        for (std::size_t i = 0; i < area; ++i) input[c * area + i] = rgba[4 * i + c] / 127.5f - 1;
    }
    const auto logits = infer(session, input, std::array<int64_t, 4>{1, 3, edge, edge});
    NSDictionary* map = readJSON(path(models, @"pixai-tagger/tags.json"));
    if ([map[@"num_classes"] unsignedLongLongValue] != logits.size()) throw std::runtime_error("PixAI vocabulary does not match the model");
    NSMutableDictionary* scoresByName = [NSMutableDictionary dictionary];
    NSDictionary* thresholds = @{@"general": @0.17, @"character": @0.27, @"copyright": @0.24};
    for (NSDictionary* category in map[@"categories"]) {
        NSString* kind = category[@"name"];
        NSNumber* cutoff = thresholds[kind];
        if (!cutoff) continue;
        NSUInteger offset = [category[@"offset"] unsignedIntegerValue];
        for (NSString* name in category[@"tags"]) {
            const double score = 1 / (1 + std::exp(-static_cast<double>(logits.at(offset++))));
            if ([kind isEqualToString:@"general"]) scoresByName[name] = @(score);
            if (score > cutoff.doubleValue) record(results, name, kind);
        }
    }
    addCandidates(scoresByName, candidates);
}

static NSArray<NSString*>* byteAlphabet() {
    NSMutableArray<NSString*>* table = [NSMutableArray arrayWithCapacity:256];
    unichar extra = 256;
    for (int i = 0; i < 256; ++i) {
        const bool direct = (i >= 33 && i <= 126) || (i >= 161 && i <= 172) || (i >= 174);
        [table addObject:[NSString stringWithFormat:@"%C", static_cast<unichar>(direct ? i : extra++)]];
    }
    return table;
}

static std::vector<int64_t> clipTokens(NSString* prompt, NSDictionary* vocabulary, NSDictionary* ranks, NSArray<NSString*>* alphabet, NSRegularExpression* words) {
    std::vector<int64_t> tokens{[vocabulary[@"<|startoftext|>"] longLongValue]};
    for (NSTextCheckingResult* match in [words matchesInString:prompt options:0 range:NSMakeRange(0, prompt.length)]) {
        NSData* bytes = [[prompt substringWithRange:match.range] dataUsingEncoding:NSUTF8StringEncoding];
        const auto* values = static_cast<const uint8_t*>(bytes.bytes);
        NSMutableArray<NSString*>* parts = [NSMutableArray arrayWithCapacity:bytes.length];
        for (NSUInteger i = 0; i < bytes.length; ++i) [parts addObject:alphabet[values[i]]];
        parts[parts.count - 1] = [parts.lastObject stringByAppendingString:@"</w>"];
        while (parts.count > 1) {
            NSNumber* best = nil;
            NSString* pair = nil;
            for (NSUInteger i = 1; i < parts.count; ++i) {
                NSString* key = [NSString stringWithFormat:@"%@ %@", parts[i - 1], parts[i]];
                NSNumber* rank = ranks[key];
                if (rank && (!best || rank.unsignedIntegerValue < best.unsignedIntegerValue)) {
                    best = rank;
                    pair = key;
                }
            }
            if (!best) break;
            for (NSUInteger i = 1; i < parts.count;) {
                NSString* key = [NSString stringWithFormat:@"%@ %@", parts[i - 1], parts[i]];
                if ([key isEqualToString:pair]) {
                    parts[i - 1] = [parts[i - 1] stringByAppendingString:parts[i]];
                    [parts removeObjectAtIndex:i];
                }
                ++i;
            }
        }
        for (NSString* part in parts) {
            NSNumber* idValue = vocabulary[part];
            if (!idValue) throw std::runtime_error("CLIP tokenizer vocabulary is incomplete");
            tokens.push_back(idValue.longLongValue);
        }
        if (tokens.size() >= 76) break;
    }
    tokens.resize(std::min<std::size_t>(tokens.size(), 76));
    tokens.push_back([vocabulary[@"<|endoftext|>"] longLongValue]);
    return tokens;
}

static void clipTags(ModelSessions& sessions, NSString* models, CGImageRef image, NSMutableArray* results, NSOrderedSet<NSString*>* candidates) {
    constexpr int edge = 224;
    constexpr std::size_t area = edge * edge, dimensions = 512;
    constexpr std::array mean{.48145466f, .4578275f, .40821073f}, deviation{.26862954f, .26130258f, .27577711f};
    const auto rgba = pixels(image, edge, true, false);
    std::vector<float> input(area * 3);
    for (std::size_t c = 0; c < 3; ++c) {
        for (std::size_t i = 0; i < area; ++i) input[c * area + i] = (rgba[4 * i + c] / 255.f - mean[c]) / deviation[c];
    }
    auto& vision = sessions.load(sessions.vision, models, @"clip/vision_model.onnx");
    const auto visionFeatures = infer(vision, input, std::array<int64_t, 4>{1, 3, edge, edge});
    if (visionFeatures.size() != dimensions) throw std::runtime_error("Unexpected CLIP image embedding size");
    const auto imageNorm = std::sqrt(std::inner_product(visionFeatures.begin(), visionFeatures.end(), visionFeatures.begin(), 0.0));
    NSDictionary* tokenizer = readJSON(path(models, @"clip/tokenizer.json"))[@"model"];
    NSMutableDictionary* ranks = [NSMutableDictionary dictionary];
    NSUInteger index = 0;
    for (id merge in tokenizer[@"merges"]) {
        NSString* pair = [merge isKindOfClass:NSArray.class] ? [merge componentsJoinedByString:@" "] : merge;
        ranks[pair] = @(index++);
    }
    const auto alphabet = byteAlphabet();
    auto words = [NSRegularExpression regularExpressionWithPattern:@"'s|'t|'re|'ve|'m|'ll|'d|[\\p{L}]+|[\\p{N}]|[^\\s\\p{L}\\p{N}]+" options:0 error:nil];
    auto& text = sessions.load(sessions.text, models, @"clip/text_model.onnx");
    constexpr NSUInteger batchSize = 16;
    for (NSUInteger start = 0; start < candidates.count; start += batchSize) {
        const NSUInteger end = std::min(candidates.count, start + batchSize);
        std::size_t width = 0;
        std::vector<std::vector<int64_t>> rows;
        for (NSUInteger i = start; i < end; ++i) {
            NSString* name = [candidates[i].lowercaseString stringByReplacingOccurrencesOfString:@"_" withString:@" "];
            rows.push_back(clipTokens([@"a photo of " stringByAppendingString:name], tokenizer[@"vocab"], ranks, alphabet, words));
            width = std::max(width, rows.back().size());
        }
        std::vector<int64_t> batch(rows.size() * width);
        for (std::size_t i = 0; i < rows.size(); ++i) std::copy(rows[i].begin(), rows[i].end(), batch.begin() + i * width);
        const auto embeddings = infer(text, batch, std::array<int64_t, 2>{static_cast<int64_t>(rows.size()), static_cast<int64_t>(width)});
        if (embeddings.size() != rows.size() * dimensions) throw std::runtime_error("Unexpected CLIP text embedding size");
        for (NSUInteger i = 0; i < rows.size(); ++i) {
            const auto* values = embeddings.data() + i * dimensions;
            const double textNorm = std::sqrt(std::inner_product(values, values + dimensions, values, 0.0));
            const double score = std::inner_product(visionFeatures.begin(), visionFeatures.end(), values, 0.0) / (imageNorm * textNorm);
            if (score >= .24) record(results, candidates[start + i], @"general");
        }
    }
}

static std::string tagImage(const char* modelPath, const char* imagePath, TaggerModels selectedModels) {
    @autoreleasepool {
        static ModelSessions sessions;
        NSString* models = [NSString stringWithUTF8String:modelPath];
        const auto image = std::unique_ptr<std::remove_pointer_t<CGImageRef>, decltype(&CGImageRelease)>(
            openImage([NSString stringWithUTF8String:imagePath]), &CGImageRelease);
        NSMutableArray* results = [NSMutableArray array];
        NSMutableOrderedSet* candidates = [NSMutableOrderedSet orderedSetWithArray:@[
            @"person", @"portrait", @"landscape", @"outdoors", @"indoors", @"building", @"street", @"city", @"car", @"bicycle",
            @"dog", @"cat", @"bird", @"food", @"flower", @"tree", @"mountain", @"ocean", @"book", @"text", @"screenshot",
            @"illustration", @"dress", @"hat", @"sitting", @"standing", @"daytime", @"night",
        ]];
        if (selectedModels != TaggerModels::PixAI) wdTags(sessions, models, image.get(), results, candidates);
        if (selectedModels != TaggerModels::WdAndClip) pixaiTags(sessions, models, image.get(), results, candidates);
        if (selectedModels != TaggerModels::PixAI) clipTags(sessions, models, image.get(), results, candidates);
        NSData* json = [NSJSONSerialization dataWithJSONObject:results options:0 error:nil];
        if (!json) throw std::runtime_error("Cannot serialize tags");
        return {static_cast<const char*>(json.bytes), json.length};
    }
}

int main(int argc, char** argv) {
    try {
        if (argc < 3 || argc > 4) throw std::runtime_error("Usage: tagger MODEL_DIRECTORY IMAGE_FILE [--wd-and-clip|--pixai]");
        auto selectedModels = TaggerModels::All;
        if (argc == 4) {
            const std::string_view selection(argv[3]);
            if (selection == "--wd-and-clip") selectedModels = TaggerModels::WdAndClip;
            else if (selection == "--pixai") selectedModels = TaggerModels::PixAI;
            else throw std::runtime_error("Unknown tagger model selection");
        }
        return runTaggerWorker(argv[1], argv[2], selectedModels, tagImage);
    } catch (const std::exception& error) {
        std::cerr << error.what() << '\n';
        return 1;
    }
}
