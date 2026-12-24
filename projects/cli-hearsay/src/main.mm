#import <Foundation/Foundation.h>
#import <AudioToolbox/AudioToolbox.h>
#import <Metal/Metal.h>
#include "hearsay.hpp"
#include <algorithm>
#include "contract.hpp"
#include <cmath>
#include <dlfcn.h>
#include <fcntl.h>
#include <filesystem>
#include <mach-o/dyld.h>
#include <mach-o/loader.h>
#include <stdexcept>
#include <sys/mman.h>
#include <sys/stat.h>
#include <unistd.h>

using namespace hearsay;
using std::string;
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

static Options optionsFor(const cli_contract::Input& input) {
    Options options;
    options.language = input.language();
    options.silenceMs = static_cast<int>(input.silence_ms());
    options.temperature = static_cast<float>(input.temperature());
    options.interrupt = input.interrupt();
    if (input.has_save_audio()) options.saveAudio = input.save_audio();
    if (input.has_reference_voice()) {
        const string path = input.reference_voice();
        NSString *name = [NSString stringWithUTF8String:path.c_str()];
        NSString *ext = name.pathExtension.lowercaseString;
        bool mp3 = [ext isEqualToString:@"mp3"];
        if (!mp3 && ![ext isEqualToString:@"wav"])
            throw runtime_error("--reference-voice accepts only .mp3 and .wav");
        NSURL *url = [NSURL fileURLWithPath:name.stringByExpandingTildeInPath];
        struct stat st{};
        if (stat(url.fileSystemRepresentation, &st) || !S_ISREG(st.st_mode))
            throw runtime_error("Reference voice must be a readable file");
        options.reference = decodeReference(url, mp3, 24000);
        options.reference16 = decodeReference(url, mp3, 16000);
    }
    if (!options.saveAudio.empty()) {
        NSString *name = [NSString stringWithUTF8String:options.saveAudio.c_str()];
        if (!name || ![name stringByTrimmingCharactersInSet:NSCharacterSet.whitespaceAndNewlineCharacterSet].length)
            throw runtime_error("--save-audio expects a directory path");
        std::filesystem::path folder(name.stringByExpandingTildeInPath.fileSystemRepresentation);
        std::error_code ec;
        std::filesystem::create_directories(folder, ec);
        if (ec || access(folder.c_str(), W_OK | X_OK))
            throw runtime_error("--save-audio requires a writable directory: " + options.saveAudio);
        options.saveAudio = std::filesystem::canonical(folder).string();
    }
    return options;
}

static Bytes mapImage() {
    uint32_t length = 0;
    _NSGetExecutablePath(nullptr, &length);
    std::vector<char> path(length);
    if (_NSGetExecutablePath(path.data(), &length)) throw runtime_error("Cannot locate hearsay");
    int fd = open(path.data(), O_RDONLY | O_CLOEXEC);
    if (fd < 0) throw runtime_error("Cannot open executable");
    struct stat st{};
    void *data = MAP_FAILED;
    if (!fstat(fd, &st)) data = mmap(nullptr, st.st_size, PROT_READ, MAP_PRIVATE, fd, 0);
    close(fd);
    if (data == MAP_FAILED) throw runtime_error("Cannot map embedded models");
    return {(const std::byte*)data, size_t(st.st_size)};
}

static Bytes asset(std::string_view name) {
    static Bytes image = mapImage();
    auto header = (const mach_header_64*)_dyld_get_image_header(0);
    auto p = (const char*)(header + 1);
    for (uint32_t i = 0; i < header->ncmds; ++i) {
        auto command = (const load_command*)p;
        if (command->cmd == LC_NOTE && command->cmdsize >= sizeof(note_command)) {
            auto note = (const note_command*)p;
            if (name == std::string_view(note->data_owner, strnlen(note->data_owner, 16)) &&
                note->offset <= image.size() && note->size <= image.size() - note->offset)
                return image.subspan(note->offset, note->size);
        }
        p += command->cmdsize;
    }
    throw runtime_error("Missing embedded resource " + string(name));
}

// dyld and Metal require filesystem paths. Only these three signed-in
// runtime assets are materialized. Model data stays mapped in the binary.
static string directory;
static void releaseFiles() {
    if (directory.empty()) return;
    for (auto file : {"/engine.dylib", "/libmlx.dylib", "/mlx.metallib"})
        unlink((directory + file).c_str());
    rmdir(directory.c_str());
    directory.clear();
}

static Run loadRuntime() {
    string pattern = string(NSTemporaryDirectory().fileSystemRepresentation) + "/hearsay.XXXXXXXX";
    if (!mkdtemp(pattern.data())) throw runtime_error("Cannot create temporary runtime directory");
    directory = pattern;
    atexit(releaseFiles);
    for (auto file : {"libmlx.dylib", "mlx.metallib", "engine.dylib"}) {
        auto data = asset(file);
        int fd = open((directory + "/" + file).c_str(), O_WRONLY | O_CREAT | O_EXCL | O_CLOEXEC, 0600);
        if (fd < 0) throw runtime_error("Cannot create temporary runtime file");
        while (!data.empty()) {
            auto n = write(fd, data.data(), data.size());
            if (n == -1 && errno == EINTR) continue;
            if (n <= 0) {
                close(fd);
                throw runtime_error("Cannot write temporary runtime file");
            }
            data = data.subspan(n);
        }
        if (close(fd)) throw runtime_error("Cannot close temporary runtime file");
    }
    auto handle = dlopen((directory + "/engine.dylib").c_str(), RTLD_NOW | RTLD_LOCAL);
    if (!handle) throw runtime_error(dlerror());
    auto run = (Run)dlsym(handle, "hearsay_run");
    if (!run) throw runtime_error(dlerror());
    return run;
}

static int startSession(const cli_contract::Input& input) {
    double started = now();
    auto options = optionsFor(input);
    if (!MTLCreateSystemDefaultDevice())
        throw runtime_error("HearSay requires access to a Metal device.");
    writeResponse({{"event", "loading"}});
    auto run = loadRuntime();
    Assets assets{asset("index"), asset("weights"), asset("silero")};
    return run(options, assets, started, releaseFiles);
}

int main(int argc, char **argv) {
    @autoreleasepool {
        signal(SIGPIPE, SIG_IGN);
        try {
            return cli_contract::run(argc, argv, startSession);
        } catch (const std::exception& e) {
            writeResponse(nullptr, {{"id", "startup-error"}, {"message", e.what()}});
            return 1;
        }
    }
}
