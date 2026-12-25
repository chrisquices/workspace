#include <cerrno>
#include "runtime.hpp"
#include "contract.hpp"
#include <mach-o/ldsyms.h>
#include <mach-o/dyld.h>
#include <mach-o/loader.h>
#include <sys/mman.h>
#include <sys/stat.h>
#include <fcntl.h>
#include <unistd.h>

namespace look {
// Every payload is an independent, page-aligned LC_NOTE inside the signed file.
static const note_command &note(string_view name) {
    const auto &image = _mh_execute_header;
    auto *p = reinterpret_cast<const uint8_t *>(&image + 1);
    const auto *end = p + image.sizeofcmds;
    for (unsigned i = 0; i < image.ncmds && end - p >= (ptrdiff_t)sizeof(load_command); ++i) {
        auto *cmd = reinterpret_cast<const load_command *>(p);
        if (cmd->cmdsize < sizeof(*cmd) || cmd->cmdsize > end - p)
            break;
        if (cmd->cmd == LC_NOTE && cmd->cmdsize == sizeof(note_command)) {
            auto *item = reinterpret_cast<const note_command *>(p);
            if (name == string_view(item->data_owner, strnlen(item->data_owner, 16)))
                return *item;
        }
        p += cmd->cmdsize;
    }
    throw std::runtime_error("Missing embedded resource " + string(name));
}

Resource::Resource(string_view name) {
    const auto &entry = note(name);
    uint32_t size = 0;
    _NSGetExecutablePath(nullptr, &size);
    vector<char> path(size);
    if (_NSGetExecutablePath(path.data(), &size))
        throw std::runtime_error("Cannot locate executable");
    int fd = open(path.data(), O_RDONLY | O_CLOEXEC);
    if (fd < 0)
        throw std::runtime_error("Cannot open executable");
    struct stat st{};
    void *ptr = MAP_FAILED;
    if (fstat(fd, &st) == 0 && entry.size && entry.offset <= uint64_t(st.st_size) &&
        entry.size <= st.st_size - entry.offset)
        ptr = mmap(nullptr, entry.size, PROT_READ, MAP_PRIVATE, fd, entry.offset);
    close(fd);
    if (ptr == MAP_FAILED)
        throw std::runtime_error("Cannot map embedded resource " + string(name));
    bytes = {static_cast<const uint8_t *>(ptr), size_t(entry.size)};
}

Resource::~Resource() {
    munmap(const_cast<uint8_t *>(bytes.data()), bytes.size());
}

static void writeResponse(const Json &body) {
    if (cli_contract::worker::active()) return cli_contract::worker::output(body);
    auto line = body.dump(-1, ' ', false, Json::error_handler_t::replace) + '\n';
    string_view bytes(line);
    const int destination = STDOUT_FILENO;
    while (!bytes.empty()) {
        auto n = write(destination, bytes.data(), bytes.size());
        if (n < 0 && errno == EINTR) continue;
        if (n <= 0) {
            cerr << "Cannot write results\n";
            exit(1);
        }
        bytes.remove_prefix(n);
    }
}

void emit(const Json &result) {
    writeResponse({{"result", result}, {"error", nullptr}});
}

void emitError(const Json &error) {
    writeResponse({{"result", nullptr}, {"error", error}});
}

Network::Network(string_view key) : weights(key) {
    static Ort::Env env(ORT_LOGGING_LEVEL_ERROR, "LookAlike");
    Ort::SessionOptions opts;
    opts.SetIntraOpNumThreads(2);
    opts.SetInterOpNumThreads(1);
    opts.SetGraphOptimizationLevel(GraphOptimizationLevel::ORT_ENABLE_ALL);
    session = Ort::Session(env, weights.bytes.data(), weights.bytes.size(), opts);
}
Engine::Engine(bool warm) : warm(warm) {}
Engine::~Engine() = default;
void Engine::release() {
    networks.clear();
}

Vec Engine::run(string_view name, span<const float> x) {
    auto found = networks.find(name);
    if (found == networks.end()) {
        if (!warm) release();
        found = networks.emplace(string(name), make_unique<Network>(name)).first;
    }
    const auto &net = found->second;
    static const auto memory = Ort::MemoryInfo::CreateCpu(OrtArenaAllocator, OrtMemTypeDefault);
    vector<int64_t> dims =
        name == "audio" ? vector<int64_t>{1, 16000} : vector<int64_t>{name == "matcher" ? 2 : 1, 3, 224, 224};
    auto input = Ort::Value::CreateTensor<float>(memory, const_cast<float *>(x.data()), x.size(), dims.data(),
                                                 dims.size());
    const char *in = "input", *out = "output";
    auto result = net->session.Run(Ort::RunOptions{nullptr}, &in, &input, 1, &out, 1);
    auto *data = result.at(0).GetTensorData<float>();
    auto n = result[0].GetTensorTypeAndShapeInfo().GetElementCount();
    if (n != (name == "descriptor" ? 512
              : name == "matcher"  ? 1
                                   : 128) ||
        !all_of(data, data + n, [](float v) { return isfinite(v); }))
        throw runtime_error("Invalid model output");
    return Vec(data, data + n);
}
} // namespace look
