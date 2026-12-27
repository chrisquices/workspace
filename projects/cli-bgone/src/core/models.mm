#import <Foundation/Foundation.h>
#import <Metal/Metal.h>
#import <CoreML/CoreML.h>
#include <CommonCrypto/CommonDigest.h>
#include <atomic>
#include <chrono>
#include <cstdlib>
#include <cstdint>
#include <cstring>
#include <fcntl.h>
#include <mach-o/dyld.h>
#include <mach-o/ldsyms.h>
#include <optional>
#include <sys/mman.h>
#include <sys/stat.h>
#include <thread>
#define ORT_API_MANUAL_INIT
#include <onnxruntime_cxx_api.h>
#include "io.hpp"
#include "network.hpp"
#include "profile.hpp"
#include "tensor_memory.hpp"
#include "tiles.hpp"
#include "matting.hpp"

namespace bgone::native {

inline std::runtime_error failure(NSError* error) {
    return std::runtime_error(error ? error.description.UTF8String : "Core ML failed without a diagnostic.");
}

inline NSArray<NSNumber*>* shape(int channels) {
    return @[@1, @(channels), @(tiles::side), @(tiles::side)];
}

inline void validate(NSDictionary<NSString*, MLFeatureDescription*>* features, NSString* name, int channels) {
    MLFeatureDescription* feature = features[name];
    MLMultiArrayConstraint* spec = feature.multiArrayConstraint;
    if (features.count != 1 || feature.type != MLFeatureTypeMultiArray ||
        spec.dataType != MLMultiArrayDataTypeFloat32 || ![spec.shape isEqualToArray:shape(channels)])
        throw std::runtime_error("Unexpected native BiRefNet feature type, name or shape.");
}

// Core ML can page file-backed weights. In-memory blobs more than tripled
// peak footprint for this model. Keep only the compiled copy during inference.
struct Directory {
    NSURL* url = nil;
    Directory() = default;
    Directory(const Directory&) = delete;
    Directory& operator=(const Directory&) = delete;
    void create() {
        // NSTemporaryDirectory can ignore the caller's private TMPDIR on macOS.
        const char* tmp = std::getenv("TMPDIR");
        std::string path = tmp && *tmp == '/' ? tmp : NSTemporaryDirectory().fileSystemRepresentation;
        path += "/bgone.XXXXXX";
        if (!mkdtemp(path.data())) ioError("Creating private Core ML directory");
        url = [NSURL fileURLWithFileSystemRepresentation:path.c_str() isDirectory:YES relativeToURL:nil];
    }
    ~Directory() {
        NSError* error = nil;
        if (url && ![[NSFileManager defaultManager] removeItemAtURL:url error:&error])
            std::fprintf(stderr, "Cannot remove temporary Core ML files: %s\n", error.description.UTF8String);
    }
};

// Core ML can retain another copy of the weights under Library/Caches.
// One invocation owns a single private home across both inference stages.
inline NSURL* cacheHome() {
    static Directory home;
    if (home.url) return home.url;
    home.create();
    const char* path = home.url.fileSystemRepresentation;
    if (setenv("HOME", path, 1) || setenv("CFFIXED_USER_HOME", path, 1))
        ioError("Isolating Core ML cache");
    return home.url;
}

inline void write(NSURL* url, std::span<const uint8_t> bytes) {
    File file(open(url.fileSystemRepresentation, O_WRONLY | O_CREAT | O_EXCL | O_CLOEXEC, 0600),
              "Creating private Core ML file");
    while (!bytes.empty()) {
        checkpoint();
        const auto n = std::min<size_t>(bytes.size(), 8 << 20);
        writeAll(file.get(), bytes.data(), n, "Writing private Core ML file");
        bytes = bytes.subspan(n);
    }
    file.close("Closing private Core ML file");
}

inline void compile(Directory& compiled, std::span<const uint8_t> program, std::span<const uint8_t> weights) {
    auto home = cacheHome();
    Directory source;
    source.create();
    // Core ML derives the temporary compiled directory name from the basename.
    auto name = [source.url.lastPathComponent stringByAppendingPathExtension:@"mlmodel"];
    auto model = [source.url URLByAppendingPathComponent:name];
    auto blobs = [source.url URLByAppendingPathComponent:@"weights" isDirectory:YES];
    if (mkdir(blobs.fileSystemRepresentation, 0700)) ioError("Creating private weights directory");
    write(model, program);
    write([blobs URLByAppendingPathComponent:@"weight.bin"], weights);
    mark("BiRefNet staged");
    checkpoint();
    NSError* error = nil;
    compiled.url = [MLModel compileModelAtURL:model error:&error];
    if (!compiled.url) throw failure(error);
    // Keep the compiler's output in the job directory too. Avoid a cross-volume
    // copy if the caller supplied a temporary directory on another disk.
    auto target = [home URLByAppendingPathComponent:compiled.url.lastPathComponent isDirectory:YES];
    if (!renamex_np(compiled.url.fileSystemRepresentation, target.fileSystemRepresentation, RENAME_EXCL))
        compiled.url = target;
    else if (errno != EXDEV)
        ioError("Moving private Core ML model");
    mark("BiRefNet compiled");
}

inline MLModel* load(Directory& compiled, bool cpu) {
    checkpoint();
    MLModelConfiguration* config = [MLModelConfiguration new];
    config.computeUnits = cpu ? MLComputeUnitsCPUOnly : MLComputeUnitsCPUAndGPU;
    NSError* error = nil;
    MLModel* model = [MLModel modelWithContentsOfURL:compiled.url configuration:config error:&error];
    checkpoint();
    if (!model) throw failure(error);
    validate(model.modelDescription.inputDescriptionsByName, @"input_image", 3);
    validate(model.modelDescription.outputDescriptionsByName, @"output_image", 1);
    return model;
}

inline MLMultiArray* inputArray() {
    NSError* error = nil;
    MLMultiArray* array = [[MLMultiArray alloc] initWithShape:shape(3)
            dataType:MLMultiArrayDataTypeFloat32 error:&error];
    if (!array) throw failure(error);
    return array;
}

inline void copyInput(MLMultiArray* array, std::span<const float> data) {
    if (data.size() != 3 * tiles::area)
        throw std::runtime_error("Invalid native BiRefNet tensor storage.");
    __block bool copied = false;
    [array getMutableBytesWithHandler:^(void* bytes, NSInteger length, NSArray<NSNumber*>* strides) {
        if (bytes && length >= NSInteger(data.size_bytes()) && strides.count == 4 &&
            strides[1].integerValue == tiles::area && strides[2].integerValue == tiles::side &&
            strides[3].integerValue == 1) {
            std::memcpy(bytes, data.data(), data.size_bytes());
            copied = true;
        }
    }];
    if (!copied) throw std::runtime_error("Unexpected native BiRefNet input layout.");
}

inline void predict(MLModel* model, MLMultiArray* array, std::span<const float> input, std::span<float> logits) {
    // Prediction is synchronous. Refill Core ML's own storage between calls.
    copyInput(array, input);
    NSError* error = nil;
    auto value = [MLFeatureValue featureValueWithMultiArray:array];
    auto provider = [[MLDictionaryFeatureProvider alloc] initWithDictionary:@{@"input_image": value}
                                                                      error:&error];
    if (!provider) throw failure(error);
    auto result = [model predictionFromFeatures:provider error:&error];
    if (!result) throw failure(error);
    MLMultiArray* output = [result featureValueForName:@"output_image"].multiArrayValue;
    if (output.dataType != MLMultiArrayDataTypeFloat32 || ![output.shape isEqualToArray:shape(1)] ||
        output.count != NSInteger(tiles::area) || logits.size() != tiles::area)
        throw std::runtime_error("Unexpected native BiRefNet prediction type or shape.");
    __block bool copied = false;
    [output getBytesWithHandler:^(const void* bytes, NSInteger length) {
        if (bytes && length >= NSInteger(logits.size_bytes()) && output.strides.count == 4 &&
            output.strides[2].integerValue == tiles::side && output.strides[3].integerValue == 1) {
            std::memcpy(logits.data(), bytes, logits.size_bytes());
            copied = true;
        }
    }];
    if (!copied) throw std::runtime_error("Unexpected native BiRefNet prediction layout.");
}

} // namespace bgone::native

namespace bgone {
using std::runtime_error;
using std::string;

struct Payload {
    char name[16];
    size_t size;
    std::array<unsigned char, CC_SHA256_DIGEST_LENGTH> hash;
};
constexpr Payload payloads[] = {
#include "payloads.inc"
};

// Pin the same file even if the executable path changes between stages.
// Each stage maps it separately so its pages can go away with its session.
class Executable {
    const uint8_t* data;
    size_t length;
    static int openImage() {
        uint32_t size = 0;
        _NSGetExecutablePath(nullptr, &size);
        std::vector<char> path(size);
        if (!size || _NSGetExecutablePath(path.data(), &size))
            throw runtime_error("Cannot locate the BGone executable.");
        return open(path.data(), O_RDONLY | O_CLOEXEC | O_NONBLOCK);
    }
public:
    Executable() {
        static const File file(openImage(), "Opening executable");
        struct stat info{};
        if (fstat(file.get(), &info)) ioError("Reading executable");
        if (!S_ISREG(info.st_mode) || info.st_size < off_t(sizeof(mach_header_64)) ||
            info.st_size > UINT32_MAX)
            throw runtime_error("Invalid executable size or type.");
        length = size_t(info.st_size);
        data = static_cast<const uint8_t*>(mmap(nullptr, length, PROT_READ, MAP_PRIVATE, file.get(), 0));
        if (data == MAP_FAILED) ioError("Mapping executable");
    }
    ~Executable() { munmap(const_cast<uint8_t*>(data), length); }
    Executable(const Executable&) = delete;
    Executable& operator=(const Executable&) = delete;

    std::span<const uint8_t> model(const char* name) const {
        auto require = [](bool valid) {
            if (!valid) throw runtime_error("Invalid or missing embedded model records.");
        };
        const auto& header = _mh_execute_header;
        size_t pos = sizeof(header), end = pos + header.sizeofcmds;
        require(end <= length && !std::memcmp(data, &header, end));
        size_t previous = end, link = 0, count = 0;
        std::span<const uint8_t> selected;
        const Payload* record = nullptr;
        for (uint32_t i = 0; i < header.ncmds; ++i) {
            require(end - pos >= sizeof(load_command));
            const auto* cmd = reinterpret_cast<const load_command*>(data + pos);
            require(cmd->cmdsize >= sizeof(*cmd) && !(cmd->cmdsize % 8) && cmd->cmdsize <= end - pos);
            if (cmd->cmd == LC_SEGMENT_64) {
                require(cmd->cmdsize >= sizeof(segment_command_64) && !count);
                const auto* seg = reinterpret_cast<const segment_command_64*>(cmd);
                require(seg->fileoff <= length && seg->filesize <= length - seg->fileoff);
                if (!std::strncmp(seg->segname, SEG_LINKEDIT, 16)) {
                    require(!link);
                    link = seg->fileoff;
                } else {
                    previous = std::max<size_t>(previous, seg->fileoff + seg->filesize);
                }
            } else if (cmd->cmd == LC_NOTE) {
                require(cmd->cmdsize == sizeof(note_command) && count < std::size(payloads));
                const auto* n = reinterpret_cast<const note_command*>(cmd);
                const auto& expected = payloads[count];
                require(!std::memcmp(n->data_owner, expected.name, sizeof(expected.name)) &&
                        n->offset == ((previous + 16383) & ~size_t(16383)) &&
                        n->offset <= link && n->size <= link - n->offset && n->size == expected.size);
                if (!std::strcmp(expected.name, name)) {
                    require(!record);
                    record = &expected;
                    selected = {data + n->offset, size_t(n->size)};
                }
                previous = n->offset + n->size;
                ++count;
            }
            pos += cmd->cmdsize;
        }
        require(pos == end && count == std::size(payloads) && !selected.empty());
        std::array<unsigned char, CC_SHA256_DIGEST_LENGTH> digest;
        CC_SHA256(selected.data(), CC_LONG(selected.size()), digest.data());
        if (digest != record->hash) throw runtime_error("Embedded model SHA-256 mismatch.");
        return selected;
    }
};

struct Tensor {
    const char* name;
    int64_t channels, side;
    size_t size() const { return size_t(channels) * side * side; }
    template<class Info> void validate(const Info& info) const {
        if (info.GetElementType() != ONNX_TENSOR_ELEMENT_DATA_TYPE_FLOAT ||
            info.GetShape() != std::vector<int64_t>{1, channels, side, side} ||
            info.GetElementCount() != size())
            throw runtime_error(string("Unexpected type or shape for tensor ") + name + ".");
    }
    Ort::Value bind(const Ort::MemoryInfo& memory, std::span<float> values) const {
        if (values.size() != size()) throw runtime_error(string("Invalid storage for ") + name + ".");
        int64_t shape[] = {1, channels, side, side};
        return Ort::Value::CreateTensor<float>(memory, values.data(), size(), shape, 4);
    }
};

static const char* label(Stage stage) {
    return stage == Stage::segmentation ? "BiRefNet" : "FBA";
}

struct MattingSession {
    static constexpr std::array<Tensor, 5> tensors{{
        {"rgb", 3, matting::side}, {"trimap", 2, matting::side}, {"norm", 3, matting::side},
        {"dist", 6, matting::side}, {"result", 7, matting::side}
    }};
    Executable executable;
    // Registered callbacks and their descriptor outlive the environment and
    // its session. ORT can request scratch from multiple worker threads.
    struct Allocator : OrtAllocator {
        Ort::MemoryInfo memory = Ort::MemoryInfo::CreateCpu(OrtDeviceAllocator, OrtMemTypeDefault);
        Allocator() : OrtAllocator{} {
            version = ORT_API_VERSION;
            Alloc = [](OrtAllocator*, size_t bytes) { return tensor::allocate(bytes); };
            Free = [](OrtAllocator*, void* p) { tensor::release(p); };
            Info = [](const OrtAllocator* self) -> const OrtMemoryInfo* {
                return static_cast<const Allocator*>(self)->memory;
            };
        }
    } allocator;
    Ort::Env env{ORT_LOGGING_LEVEL_ERROR, "BGone"};
    Ort::Session session{nullptr};
    Ort::RunOptions options;
    std::atomic<bool> finished{};
    std::thread monitor;

    MattingSession() {
        env.DisableTelemetryEvents();
        const auto bytes = executable.model("fba");
        mark("FBA mapped");
        checkpoint();
        Ort::ThrowOnError(Ort::GetApi().RegisterAllocator(env, &allocator));
        auto load = [&](bool coreML) {
            Ort::SessionOptions opts;
            opts.SetIntraOpNumThreads(4).DisableMemPattern().DisableCpuMemArena();
            opts.AddConfigEntry("session.use_env_allocators", "1");
#ifdef BGONE_TRACE_OPERATORS
            opts.EnableProfiling("FBA");
#endif
            if (coreML) {
                opts.AppendExecutionProvider("CoreML", {{"ModelFormat", "MLProgram"},
                    {"MLComputeUnits", "CPUAndGPU"}, {"RequireStaticInputShapes", "1"}});
            }
            return Ort::Session(env, bytes.data(), bytes.size(), opts);
        };
#ifndef BGONE_CPU_TEST
        if (MTLCreateSystemDefaultDevice()) {
            try {
                session = load(true);
            } catch (const Ort::Exception& error) {
                const string reason = error.what();
                const auto code = error.GetOrtErrorCode();
                // Only provider setup/compilation failures can retry on the CPU.
                if ((code != ORT_EP_FAIL && code != ORT_FAIL && code != ORT_NOT_IMPLEMENTED) ||
                    (reason.find("CoreML") == string::npos && reason.find("Core ML") == string::npos &&
                     reason.find("Error compiling model") == string::npos) ||
                    reason.find("alloc") != string::npos || reason.find("memory") != string::npos)
                    throw;
                std::fprintf(stderr, "FBA Core ML initialization failed, using CPU: %s\n", error.what());
            }
        } else {
            std::fprintf(stderr, "FBA Core ML unavailable, using CPU.\n");
        }
#endif
        const bool cpu = !session;
        if (cpu) session = load(false);
#ifdef BGONE_PROFILE
        std::fprintf(stderr, "FBA session %s\n", cpu ? "CPU" : "CPUAndGPU");
#endif
        checkpoint();

        if (session.GetInputCount() + 1 != tensors.size() || session.GetOutputCount() != 1)
            throw runtime_error("Incorrect number of model tensors.");
        Ort::AllocatorWithDefaultOptions names;
        for (size_t i = 0; i < tensors.size(); ++i) {
            const bool out = i == tensors.size() - 1;
            const auto name = out ? session.GetOutputNameAllocated(0, names)
                                  : session.GetInputNameAllocated(i, names);
            const auto info = out ? session.GetOutputTypeInfo(0) : session.GetInputTypeInfo(i);
            if (std::strcmp(name.get(), tensors[i].name) || info.GetONNXType() != ONNX_TYPE_TENSOR)
                throw runtime_error("Unexpected model input or output.");
            tensors[i].validate(info.GetTensorTypeAndShapeInfo());
        }
        mark("FBA ready");
        // A single prediction may take minutes. Request termination between
        // ORT kernels without calling runtime APIs from a signal handler.
        monitor = std::thread([this] {
            while (!finished.load(std::memory_order_relaxed)) {
                if (cancelled()) {
                    const auto& api = Ort::GetApi();
                    if (auto error = api.RunOptionsSetTerminate(options)) api.ReleaseStatus(error);
                    return;
                }
                std::this_thread::sleep_for(std::chrono::milliseconds(50));
            }
        });
    }

    ~MattingSession() {
        finished.store(true, std::memory_order_relaxed);
        if (monitor.joinable()) monitor.join();
    }

    void predict(std::initializer_list<std::span<float>> inputs, Plane& result, size_t tile) {
        if (inputs.size() + 1 != tensors.size()) throw runtime_error("Missing input.");
        std::array<const char*, 4> names{};
        std::vector<Ort::Value> bound;
        for (auto values : inputs) {
            const auto& spec = tensors[bound.size()];
            names[bound.size()] = spec.name;
            bound.emplace_back(spec.bind(allocator.memory, values));
        }
        const auto& spec = tensors.back();
        auto output = spec.bind(allocator.memory, result);
        mark("FBA bound", tile);
        session.Run(options, names.data(), bound.data(), bound.size(), &spec.name, &output, 1);
        mark("FBA returned", tile);
        spec.validate(output.GetTensorTypeAndShapeInfo());
    }
};

struct Network::Runtime {
    Stage stage;
    std::optional<MattingSession> fba;
    native::Directory compiled;
    MLModel* model = nil;
    MLMultiArray* input = nil;

    explicit Runtime(Stage s) : stage(s) {
        if (stage == Stage::matting) {
            mark("FBA mapping");
            Ort::InitApi();
            fba.emplace();
            return;
        }

        mark("BiRefNet mapping");
        {
            Executable executable;
            const auto program = executable.model("mlprogram");
            const auto weights = executable.model("mlweights");
            mark("BiRefNet mapped");
            checkpoint();
            native::compile(compiled, program, weights);
        } // Core ML now uses the compiled files.
#ifdef BGONE_CPU_TEST
        const bool cpu = true;
#else
        const bool cpu = !MTLCreateSystemDefaultDevice();
        if (cpu) std::fprintf(stderr, "BiRefNet Metal unavailable, using CPU.\n");
#endif
        model = native::load(compiled, cpu);
        input = native::inputArray();
#ifdef BGONE_PROFILE
        std::fprintf(stderr, "BiRefNet session %s\n", cpu ? "NativeCPU" : "Native");
#endif
        mark("BiRefNet ready");
    }

    void predict(std::initializer_list<std::span<float>> inputs, Plane& result, size_t tile) {
        if (fba) return fba->predict(inputs, result, tile);
        if (inputs.size() != 1) throw runtime_error("Expected one BiRefNet input.");
        native::predict(model, input, *inputs.begin(), result);
    }
};

Network::Network(Stage stage) {
    @autoreleasepool {
        try {
            runtime = std::make_unique<Runtime>(stage);
        } catch (const std::exception& e) {
            throw runtime_error(string(label(stage)) + " initialization failed: " + e.what());
        }
    }
}

Network::~Network() {
    @autoreleasepool { runtime.reset(); }
}

void Network::run(std::initializer_list<std::span<float>> inputs, Plane& result,
                  size_t tile, size_t total) {
    checkpoint();
    @autoreleasepool {
        try {
            runtime->predict(inputs, result, tile);
            if (!std::all_of(result.begin(), result.end(), [](float x) { return std::isfinite(x); }))
                throw runtime_error("Model returned a nonfinite value.");
        } catch (const std::exception& e) {
            throw runtime_error(string(label(runtime->stage)) + " inference failed on tile " +
                                std::to_string(tile) + " of " + std::to_string(total) + ". " + e.what());
        }
    }
    checkpoint();
}
} // namespace bgone
