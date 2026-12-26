#include "io.hpp"
#include "profile.hpp"
#include "contract.hpp"
#include "core/mcp.hpp"
#include <atomic>
#include <csignal>
#include <optional>
#include <cstdio>
#include <fcntl.h>
#include <string_view>

namespace bgone {
using std::string;
using std::string_view;
using Json = nlohmann::json;

static std::atomic<sig_atomic_t> interrupted{};
static_assert(decltype(interrupted)::is_always_lock_free);
static void cancel(int signal) { interrupted.store(signal, std::memory_order_relaxed); }
bool cancelled() noexcept { return interrupted.load(std::memory_order_relaxed) != 0; }
void checkpoint() {
    if (cancelled()) throw std::runtime_error("Cancelled.");
}

struct Usage : std::runtime_error { using std::runtime_error::runtime_error; };

struct Job {
    string input, output;
    Mode mode;
    string receipt(Grid grid, size_t calls) const {
        const char* level = mode == Mode::fast ? "fast" : mode == Mode::max ? "max" : "balanced";
        Json result{{"input",input},{"output",output},{"mode",level},{"width",grid.width},
                    {"height",grid.height},{"format","png"},{"alpha",true},
                    {"birefnet_tiles",calls},{"fba",mode != Mode::fast}};
        return Json{{"result",std::move(result)},{"error",nullptr}}.dump() + "\n";
    }
};

Job parse(const cli_contract::Input& request) {
    for (const auto& arg : {request.input(), request.output()}) {
        const auto colon = arg.find(':');
        if (arg.empty() || (colon != string::npos && colon < arg.find('/') &&
                (arg.compare(colon, 3, "://") == 0 || arg.starts_with("file:") || arg.starts_with("data:"))))
            throw Usage("Expected nonempty local file paths.");
    }
    auto level = request.mode();
    return {request.input(), request.output(),
            level == "fast" ? Mode::fast : level == "max" ? Mode::max : Mode::balanced};
}

int failure(int fd, int status, const char* id, string_view message) noexcept {
    try {
        Json body{{"result",nullptr},{"error",{{"id",id},{"message",message}}}};
        auto line = body.dump(-1, ' ', false, Json::error_handler_t::replace) + "\n";
        writeAll(fd, line.data(), line.size(), "Writing error");
    } catch (...) {
        std::fprintf(stderr, "BGone: %.*s\n", int(message.size()), message.data());
    }
    return status;
}

int command(const cli_contract::Input& request) {
    if (request.mcp()) {
        using cli_contract::mcp::Access;
        return cli_contract::mcp::serve(request.values, {
            {"", "Remove the background from a local image and save a new transparent PNG. Existing files are never replaced.", Access::create},
        });
    }
    std::signal(SIGPIPE, SIG_IGN);
    std::signal(SIGXFSZ, SIG_IGN);
    const char* stage = "Starting BGone";
    std::optional<File> reply;
    int receiptFD = STDOUT_FILENO;
    try {
        auto job = parse(request);
        // Keep native compiler diagnostics off the JSON channel through teardown.
        reply.emplace(fcntl(STDOUT_FILENO, F_DUPFD_CLOEXEC, 3), "Saving stdout");
        receiptFD = reply->get();
        if (dup2(STDERR_FILENO, STDOUT_FILENO) < 0) ioError("Redirecting runtime diagnostics");
        std::signal(SIGINT, cancel);
        std::signal(SIGTERM, cancel);
        mark("start");
        Destination destination(job.output);
        stage = "Decoding input";
        auto image = decode(job.input, job.mode);
        checkpoint();
        mark("decode");
        stage = "BiRefNet";
        size_t calls = 0;
        auto mask = segment(image, job.mode, calls);
        Pixels().swap(image.resized);
        checkpoint();
        mark("segmentation released");
        stage = job.mode == Mode::fast ? "Applying mask" : "FBA";
        auto result = finish(image, job.mode, std::move(mask));
        mark("composition");
        stage = "Publishing PNG";
        const auto receipt = job.receipt(image.grid, calls);
        destination.publish(image.grid, result);
        writeAll(receiptFD, receipt.data(), receipt.size(), "Writing receipt");
        mark("published");
    } catch (const Usage& e) {
        return failure(receiptFD, 2, "invalid-input", e.what());
    } catch (const std::exception& e) {
        if (interrupted)
            return failure(receiptFD, 128 + interrupted, "cancelled", "Cancelled.");
        if (dynamic_cast<const std::bad_alloc*>(&e))
            return failure(receiptFD, 1, "out-of-memory", "Insufficient memory.");
        return failure(receiptFD, 1, "runtime-error", e.what());
    } catch (...) {
        char message[160];
        std::snprintf(message, sizeof(message), "%s failed. Check available memory and system resources.", stage);
        return failure(receiptFD, 1, "runtime-error", message);
    }
    mark("exit");
    return 0;
}
} // namespace bgone

int main(int argc, char** argv) {
    @autoreleasepool {
        return cli_contract::run(argc, argv, bgone::command);
    }
}
