#include "networks.hpp"
#include <array>
#include <cctype>
#include <stdexcept>

namespace hearsay {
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
    hints = Json::parse(assets.zipHints.begin(),assets.zipHints.end()).get<std::map<string,string>>();
    const auto& general = hints.at("general");
    config.hotwords_buf = general.data();
    config.hotwords_buf_size = int32_t(general.size());
    config.hotwords_score = 3.f;
    config.enable_endpoint = 0; // Silero owns the user's silence threshold.
    recognizer.reset(SherpaOnnxCreateOnlineRecognizer(&config));
    if (!recognizer) throw std::runtime_error("Cannot load the Zipformer recognizer");
}

Zipformer::Stream Zipformer::start(const string& group) const {
    Stream stream;
    auto it = hints.find(browser(group) ? "browser" : group);
    if (it != hints.end())
        stream.handle.reset(SherpaOnnxCreateOnlineStreamWithHotwords(recognizer.get(),it->second.c_str()));
    if (!stream.handle) stream.handle.reset(SherpaOnnxCreateOnlineStream(recognizer.get()));
    if (!stream.handle) throw std::runtime_error("Cannot start the speech recognizer");
    return stream;
}

std::string Zipformer::decode(Stream& stream, std::span<const float> samples, bool final, int silenceMs) const {
    auto handle = stream.handle.get();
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
    if (!result || !result->text) throw std::runtime_error("Cannot read the transcript");
    std::string text(result->text);
    for (char& c : text) c = char(std::tolower(static_cast<unsigned char>(c)));
    stream.samples += samples.size();
    return text;
}

} // namespace hearsay
