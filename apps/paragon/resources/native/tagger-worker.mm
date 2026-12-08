#import <Foundation/Foundation.h>
#include "tagger-worker.h"

#include <CommonCrypto/CommonDigest.h>
#include <mach-o/dyld.h>
#include <sys/file.h>
#include <sys/socket.h>
#include <sys/stat.h>
#include <sys/un.h>
#include <fcntl.h>
#include <poll.h>
#include <unistd.h>

#include <array>
#include <cerrno>
#include <cstdio>
#include <filesystem>
#include <iostream>
#include <stdexcept>
#include <string_view>
#include <system_error>

extern char** environ;

namespace {
constexpr int idleTimeoutMilliseconds = 300'000;
constexpr unsigned requestTimeoutSeconds = 40;

int checked(int result, const char* operation) {
    if (result == -1) throw std::system_error(errno, std::generic_category(), operation);
    return result;
}

class Descriptor {
    int fd;

public:
    explicit Descriptor(int fd) : fd(fd) {}
    Descriptor(const Descriptor&) = delete;
    Descriptor& operator=(const Descriptor&) = delete;
    ~Descriptor() { close(fd); }
    int get() const { return fd; }
};

class WorkerAddress {
public:
    sockaddr_un socket{};
    std::string lock;

    explicit WorkerAddress(const std::string& models) {
        std::array<unsigned char, CC_SHA256_DIGEST_LENGTH> digest{};
        CC_SHA256(models.data(), static_cast<CC_LONG>(models.size()), digest.data());
        char key[25];
        for (std::size_t i = 0; i < 12; ++i) std::snprintf(key + i * 2, 3, "%02x", static_cast<unsigned>(digest[i]));
        const auto directory = std::filesystem::path(NSTemporaryDirectory().fileSystemRepresentation);
        const auto name = (directory / (std::string("paragon-tagger-v2-") + key)).string();
        lock = name + ".lock";
        const auto filename = name + ".sock";
        if (filename.size() >= sizeof(socket.sun_path)) throw std::runtime_error("Tagger socket path is too long");
        filename.copy(socket.sun_path, filename.size());
        socket.sun_family = AF_UNIX;
        socket.sun_len = SUN_LEN(&socket);
    }

    const sockaddr* address() const { return reinterpret_cast<const sockaddr*>(&socket); }
};

std::string receive(int fd, std::size_t limit) {
    std::string result;
    std::array<char, 4096> buffer;
    for (;;) {
        const auto count = recv(fd, buffer.data(), buffer.size(), 0);
        if (count == 0) return result;
        if (count < 0 && errno == EINTR) continue;
        if (count < 0) throw std::system_error(errno, std::generic_category(), "Read from tagger socket");
        if (result.size() + static_cast<std::size_t>(count) > limit) throw std::runtime_error("Tagger message is too large");
        result.append(buffer.data(), static_cast<std::size_t>(count));
    }
}

void transmit(int fd, std::string_view message) {
    while (!message.empty()) {
        const auto count = send(fd, message.data(), message.size(), 0);
        if (count < 0 && errno == EINTR) continue;
        if (count <= 0) throw std::system_error(errno, std::generic_category(), "Write to tagger socket");
        message.remove_prefix(static_cast<std::size_t>(count));
    }
}

void ignoreBrokenPipe(int fd) {
    const int enabled = 1;
    checked(setsockopt(fd, SOL_SOCKET, SO_NOSIGPIPE, &enabled, sizeof(enabled)), "Configure tagger socket");
}

void startWorker(int listener, const std::string& models) {
    std::array<char, PATH_MAX> executable;
    uint32_t length = executable.size();
    if (_NSGetExecutablePath(executable.data(), &length) != 0) throw std::runtime_error("Tagger executable path is too long");
    char* args[] = {executable.data(), const_cast<char*>("--worker"), const_cast<char*>(models.c_str()), nullptr};

    // The detached worker must never retain the calling process's output pipes.
    const auto child = checked(fork(), "Start tagger worker");
    if (child == 0) {
        if (setsid() == -1 || dup2(listener, STDIN_FILENO) == -1) _exit(1);
        const int output = open("/dev/null", O_WRONLY);
        if (output == -1 || dup2(output, STDOUT_FILENO) == -1 || dup2(output, STDERR_FILENO) == -1) _exit(1);
        close(output);
        execve(executable.data(), args, environ);
        _exit(1);
    }
}

void connectWorker(int client, const WorkerAddress& address, const std::string& models) {
    const Descriptor lock(checked(open(address.lock.c_str(), O_CREAT | O_NOFOLLOW | O_CLOEXEC, 0600), "Open tagger lock"));
    checked(flock(lock.get(), LOCK_EX), "Lock tagger startup");
    if (connect(client, address.address(), address.socket.sun_len) == 0) return;
    if (errno != ENOENT && errno != ECONNREFUSED) checked(-1, "Connect to tagger worker");

    if (unlink(address.socket.sun_path) == -1 && errno != ENOENT) checked(-1, "Remove stale tagger socket");
    const Descriptor listener(checked(socket(AF_UNIX, SOCK_STREAM, 0), "Create tagger listener"));
    checked(fcntl(listener.get(), F_SETFD, FD_CLOEXEC), "Configure tagger listener");
    checked(bind(listener.get(), address.address(), address.socket.sun_len), "Bind tagger listener");
    checked(listen(listener.get(), SOMAXCONN), "Listen for tagging requests");
    startWorker(listener.get(), models);
    checked(connect(client, address.address(), address.socket.sun_len), "Connect to new tagger worker");
}

void handleRequest(int client, const std::string& models, TagImage tagImage) {
    uid_t uid;
    gid_t gid;
    if (getpeereid(client, &uid, &gid) == -1 || uid != geteuid()) return;

    ignoreBrokenPipe(client);
    const timeval timeout{2, 0};
    checked(setsockopt(client, SOL_SOCKET, SO_RCVTIMEO, &timeout, sizeof(timeout)), "Set tagger request read timeout");
    checked(setsockopt(client, SOL_SOCKET, SO_SNDTIMEO, &timeout, sizeof(timeout)), "Set tagger response write timeout");
    std::string response;
    try {
        const auto request = receive(client, PATH_MAX + 1);
        if (request.size() < 2 || request[1] != '/' || request.find('\0') != std::string::npos) {
            throw std::runtime_error("Invalid tagger image path");
        }
        const auto selectedModels = static_cast<TaggerModels>(request.front());
        if (selectedModels != TaggerModels::All && selectedModels != TaggerModels::WdAndClip && selectedModels != TaggerModels::PixAI) {
            throw std::runtime_error("Invalid tagger model selection");
        }
        alarm(requestTimeoutSeconds);
        response = '0' + tagImage(models.c_str(), request.c_str() + 1, selectedModels);
    } catch (const std::exception& error) {
        response = std::string("1") + error.what();
    }
    alarm(0);
    transmit(client, response);
}

void serve(const WorkerAddress& address, const std::string& models, TagImage tagImage) {
    int signalSockets[2];
    checked(socketpair(AF_UNIX, SOCK_DGRAM, 0, signalSockets), "Create tagger memory pressure signal");
    const Descriptor pressureRead(signalSockets[0]);
    const Descriptor pressureWrite(signalSockets[1]);
    ignoreBrokenPipe(pressureWrite.get());
    const int signalOutput = pressureWrite.get();
    const auto pressure = dispatch_source_create(DISPATCH_SOURCE_TYPE_MEMORYPRESSURE, 0,
        DISPATCH_MEMORYPRESSURE_WARN | DISPATCH_MEMORYPRESSURE_CRITICAL, dispatch_get_global_queue(QOS_CLASS_UTILITY, 0));
    if (pressure) {
        dispatch_source_set_event_handler(pressure, ^{
            const char signal = 1;
            send(signalOutput, &signal, 1, MSG_DONTWAIT);
        });
        dispatch_activate(pressure);
    }

    std::array<pollfd, 2> ready{{{STDIN_FILENO, POLLIN, 0}, {pressureRead.get(), POLLIN, 0}}};
    for (;;) {
        checked(poll(ready.data(), ready.size(), idleTimeoutMilliseconds), "Wait for tagging requests");
        if (ready[1].revents & POLLIN) {
            char signal;
            recv(pressureRead.get(), &signal, 1, MSG_DONTWAIT);
        }
        if (!(ready[0].revents & POLLIN)) {
            const Descriptor lock(checked(open(address.lock.c_str(), O_NOFOLLOW | O_CLOEXEC), "Open tagger lock"));
            checked(flock(lock.get(), LOCK_EX), "Lock tagger shutdown");
            if (checked(poll(ready.data(), 1, 0), "Check for waiting tagging requests") == 0) {
                checked(unlink(address.socket.sun_path), "Remove idle tagger socket");
                break;
            }
        }

        const Descriptor peer(checked(accept(STDIN_FILENO, nullptr, nullptr), "Accept tagging request"));
        try {
            handleRequest(peer.get(), models, tagImage);
        } catch (const std::system_error&) {
            // The request's caller has disconnected or timed out.
        }
    }
    if (pressure) dispatch_source_cancel(pressure);
}
}

int runTaggerWorker(const char* mode, const char* requestedPath, TaggerModels selectedModels, TagImage tagImage) {
    @autoreleasepool {
        const bool worker = std::string_view(mode) == "--worker";
        const auto models = std::filesystem::canonical(worker ? requestedPath : mode).string();
        const WorkerAddress address(models);
        umask(0077);
        if (worker) {
            serve(address, models, tagImage);
            return 0;
        }

        const auto image = std::filesystem::absolute(requestedPath).string();
        const Descriptor client(checked(socket(AF_UNIX, SOCK_STREAM, 0), "Create tagger client"));
        checked(fcntl(client.get(), F_SETFD, FD_CLOEXEC), "Configure tagger client");
        ignoreBrokenPipe(client.get());
        connectWorker(client.get(), address, models);
        transmit(client.get(), static_cast<char>(selectedModels) + image);
        checked(shutdown(client.get(), SHUT_WR), "End tagger request");
        const auto response = receive(client.get(), 8 * 1024 * 1024);
        if (response.empty()) throw std::runtime_error("Tagger worker stopped before returning a result");
        if (response.front() != '0') throw std::runtime_error(response.substr(1));
        std::cout.write(response.data() + 1, response.size() - 1);
        std::cout << '\n';
        return 0;
    }
}
