#import <Foundation/Foundation.h>
#import <AudioToolbox/AudioToolbox.h>
#include "models.hpp"
#include "vad.hpp"
#include <algorithm>
#include <cmath>
#include <filesystem>
#include <sys/stat.h>
#include <stdexcept>

namespace hearsay {
using std::runtime_error;

static void checkAudio(OSStatus code) {
    if (code != noErr) throw runtime_error("Cannot decode the reference voice (Core Audio " +
                                           std::to_string(code) + ")");
}

static std::vector<float> decodeReference(NSURL *url, bool mp3, int rate) {
    ExtAudioFileRef file = nullptr;
    checkAudio(ExtAudioFileOpenURL((__bridge CFURLRef)url, &file));
    struct Close { ExtAudioFileRef f; ~Close() { ExtAudioFileDispose(f); } } close{file};
    AudioFileID id = nullptr;
    UInt32 size = sizeof(id);
    checkAudio(ExtAudioFileGetProperty(file, kExtAudioFileProperty_AudioFile, &size, &id));
    AudioFileTypeID format = 0;
    size = sizeof(format);
    checkAudio(AudioFileGetProperty(id, kAudioFilePropertyFileFormat, &size, &format));
    if (format != (mp3 ? kAudioFileMP3Type : kAudioFileWAVEType))
        throw runtime_error("Reference file contents must match the MP3 or WAV extension");
    AudioStreamBasicDescription pcm{};
    pcm.mSampleRate = rate;
    pcm.mFormatID = kAudioFormatLinearPCM;
    pcm.mFormatFlags = kAudioFormatFlagsNativeFloatPacked;
    pcm.mBytesPerPacket = pcm.mBytesPerFrame = sizeof(float);
    pcm.mFramesPerPacket = pcm.mChannelsPerFrame = 1;
    pcm.mBitsPerChannel = 32;
    checkAudio(ExtAudioFileSetProperty(file, kExtAudioFileProperty_ClientDataFormat, sizeof(pcm), &pcm));
    // Bound decoder work even for an hour-long file passed as a voice sample.
    std::vector<float> audio(60 * rate);
    size_t offset = 0;
    while (offset < audio.size()) {
        UInt32 count = UInt32(std::min<size_t>(8192, audio.size() - offset));
        AudioBufferList buffers{1, {{1, UInt32(count * sizeof(float)), audio.data() + offset}}};
        checkAudio(ExtAudioFileRead(file, &count, &buffers));
        if (!count) break;
        offset += count;
    }
    audio.resize(offset);
    if (offset < size_t(rate / 4)) throw runtime_error("Reference voice is too short to encode");
    float peak = 0;
    for (float sample : audio) {
        if (!std::isfinite(sample)) throw runtime_error("Invalid reference audio samples");
        peak = std::max(peak, std::abs(sample));
    }
    if (peak < 1e-5f) throw runtime_error("Reference voice contains silence only");
    return audio;
}

void Model::prepareVoice(const Assets& assets, const Cancel& cancel) {
    if (options.voice.empty()) return;
    const auto& path = options.voice;
    NSString *name = [NSString stringWithUTF8String:path.c_str()];
    NSString *ext = name.pathExtension.lowercaseString;
    bool mp3 = [ext isEqualToString:@"mp3"];
    if (!mp3 && ![ext isEqualToString:@"wav"])
        throw runtime_error("--speech-voice-reference accepts only .mp3 and .wav");
    NSURL *url = [NSURL fileURLWithPath:name.stringByExpandingTildeInPath];
    struct stat st{};
    if (stat(url.fileSystemRepresentation, &st) || !S_ISREG(st.st_mode))
        throw runtime_error("Reference voice must be a readable file");
    auto input = decodeReference(url, mp3, 16000);
    Detector check(assets.silero, options.silenceMs);
    if (!check.containsSpeech(input)) throw runtime_error("No speech detected in the reference voice");
    Transcript transcript;
    auto text = transcribe(input, cancel, transcript, false);
    if (text.empty()) throw runtime_error("No words detected in the reference voice");
    referenceText = tokenize(text);
    prepareSpeaker(decodeReference(url, mp3, 24000), cancel);
}

Options::Options(const Json& fields, const Options* current) {
    // A running session may reuse values supplied for an active feature.
    // Startup and newly enabled features have no inherited settings.
    Json supplied = fields;
    const Json active = current ? current->describe() : Json::object();
    auto take = [&](const string& key) -> Json {
        auto it = supplied.find(key);
        if (it == supplied.end()) {
            if (active.contains(key)) return active.at(key);
            throw runtime_error("Missing required setting: " + key);
        }
        auto value = std::move(*it);
        supplied.erase(it);
        return value;
    };
    auto flag = [&](const string& key) {
        auto value = take(key);
        if (!value.is_boolean()) throw runtime_error(key + " expects a boolean");
        return value.get<bool>();
    };
    auto positive = [&](const string& key) {
        auto value = take(key);
        if (!value.is_number_integer() || value < 1 || value > INT_MAX)
            throw runtime_error(key + " expects a positive integer up to 2147483647");
        return value.get<int>();
    };
    auto path = [&](const string& key) -> string {
        auto value = take(key);
        if (value == "none") return {};
        if (value.is_string()) {
            auto name = value.get<string>();
            if (name.find('\0') == string::npos && !trim(name).empty()) return name;
        }
        throw runtime_error(key + " expects a nonempty path or none");
    };

    commands = flag("enable-commands");
    dictation = flag("enable-dictation");
    speech = flag("enable-speech");
    diagnostics = flag("enable-diagnostics");
    silenceMs = positive("mic-input-silence-ms");
    if (commands) commandSilenceMs = positive("commands-silence-ms");
    if (dictation) timeout = positive("dictation-timeout-seconds");
    if (speech) {
        auto value = take("speech-temperature");
        if (!value.is_number() || value < 0 || value > 1.5)
            throw runtime_error("speech-temperature expects a number from 0 to 1.5");
        temperature = value.get<float>();
        voice = path("speech-voice-reference");
        saveAudio = path("speech-save-audio");
    }
    if (!supplied.empty()) throw runtime_error("Unknown or inactive setting: " + supplied.begin().key());
    if (!saveAudio.empty()) {
        NSString *name = [NSString stringWithUTF8String:saveAudio.c_str()];
        if (!name || ![name stringByTrimmingCharactersInSet:NSCharacterSet.whitespaceAndNewlineCharacterSet].length)
            throw runtime_error("--speech-save-audio expects a directory path");
        std::filesystem::path folder(name.stringByExpandingTildeInPath.fileSystemRepresentation);
        std::error_code ec;
        std::filesystem::create_directories(folder, ec);
        if (ec || access(folder.c_str(), W_OK | X_OK))
            throw runtime_error("--speech-save-audio requires a writable directory: " + saveAudio);
        saveAudio = std::filesystem::canonical(folder).string();
    }
}

Json Options::describe() const {
    Json fields{{"enable-commands",commands},{"enable-dictation",dictation},{"enable-speech",speech},
                {"enable-diagnostics",diagnostics},{"mic-input-silence-ms",silenceMs}};
    if (commands) fields["commands-silence-ms"] = commandSilenceMs.value();
    if (dictation) fields["dictation-timeout-seconds"] = timeout.value();
    if (speech) {
        fields["speech-temperature"] = temperature.value();
        fields["speech-voice-reference"] = voice.empty() ? "none" : voice;
        fields["speech-save-audio"] = saveAudio.empty() ? "none" : saveAudio;
    }
    return fields;
}

}  // namespace hearsay
