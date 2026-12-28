#import <Foundation/Foundation.h>
#include "shared.hpp"
#include <array>
#include <cctype>
#include <stdexcept>

namespace hearsay {
namespace {
// The macOS C API opens ONNX networks by path. Keep them in a private
// directory only during construction, including on a failed configuration.
struct Networks {
    std::string directory = std::string(NSTemporaryDirectory().fileSystemRepresentation) + "/hearsay.asr.XXXXXXXX";

    Networks() {
        if (!mkdtemp(directory.data())) throw std::runtime_error("Cannot stage Zipformer models");
    }
    ~Networks() {
        [NSFileManager.defaultManager removeItemAtPath:@(directory.c_str()) error:nil];
    }
    std::string write(const char* file, Bytes bytes) const {
        auto path = directory + "/" + file;
        NSData *data = [NSData dataWithBytesNoCopy:const_cast<std::byte*>(bytes.data())
                                           length:bytes.size() freeWhenDone:NO];
        if (bytes.empty() || ![data writeToFile:@(path.c_str()) options:NSDataWritingWithoutOverwriting error:nil])
            throw std::runtime_error("Cannot write Zipformer model " + std::string(file));
        return path;
    }
};
} // namespace

Zipformer::Zipformer(const Assets& assets) {
    if (assets.zipTokens.empty() || assets.zipTokens.size() > INT32_MAX || assets.zipHints.size() > INT32_MAX)
        throw std::runtime_error("Invalid Zipformer vocabulary");
    Networks files;
    auto encoder = files.write("encoder.onnx", assets.zipEncoder);
    auto decoder = files.write("decoder.onnx", assets.zipDecoder);
    auto joiner = files.write("joiner.onnx", assets.zipJoiner);
    SherpaOnnxOnlineRecognizerConfig config{};
    config.feat_config = {16000, 80};
    auto& model = config.model_config;
    model.transducer = {encoder.c_str(), decoder.c_str(), joiner.c_str()};
    model.model_type = "zipformer";
    model.provider = "cpu";
    model.num_threads = 1;
    model.tokens_buf = reinterpret_cast<const char*>(assets.zipTokens.data());
    model.tokens_buf_size = int32_t(assets.zipTokens.size());
    config.decoding_method = method;
    config.max_active_paths = paths;
    config.hotwords_buf = reinterpret_cast<const char*>(assets.zipHints.data());
    config.hotwords_buf_size = int32_t(assets.zipHints.size());
    config.hotwords_score = 3.f;
    config.enable_endpoint = 0; // Silero owns the user's silence threshold.
    recognizer.reset(SherpaOnnxCreateOnlineRecognizer(&config));
    if (!recognizer) throw std::runtime_error("Cannot load the Zipformer command recognizer");
}

std::string Zipformer::decode(Stream& stream, std::span<const float> samples, bool final, int silenceMs) const {
    if (!stream.handle) stream.handle.reset(SherpaOnnxCreateOnlineStream(recognizer.get()));
    auto handle = stream.handle.get();
    if (!handle) throw std::runtime_error("Cannot start the command recognizer");
    if (!samples.empty())
        SherpaOnnxOnlineStreamAcceptWaveform(handle, 16000, samples.data(), int32_t(samples.size()));
    if (final) {
        // Supply the tail context immediately. No extra microphone wait.
        static constexpr std::array<float, 480 * 16> silence{};
        // One decoder stride suffices after eight quiet frames. Keep the
        // extra right context when the caller ends speech sooner.
        int tailMs = silenceMs >= 256 ? 320 : 480;
        SherpaOnnxOnlineStreamAcceptWaveform(handle, 16000, silence.data(), tailMs * 16);
        SherpaOnnxOnlineStreamInputFinished(handle);
    }
    while (SherpaOnnxIsOnlineStreamReady(recognizer.get(), handle))
        SherpaOnnxDecodeOnlineStream(recognizer.get(), handle);
    std::unique_ptr<const SherpaOnnxOnlineRecognizerResult, decltype(&SherpaOnnxDestroyOnlineRecognizerResult)>
        result(SherpaOnnxGetOnlineStreamResult(recognizer.get(), handle), SherpaOnnxDestroyOnlineRecognizerResult);
    if (!result || !result->text) throw std::runtime_error("Cannot read the command transcript");
    std::string text(result->text);
    for (char& c : text) c = char(std::tolower(static_cast<unsigned char>(c)));
    stream.samples += samples.size();
    return text;
}

} // namespace hearsay
