#pragma once
#include "core.hpp"
#include <cerrno>
#include <cstring>
#include <unistd.h>

namespace bgone {

[[noreturn]] inline void ioError(const char* stage) {
    // The static runtime carries hidden C++ RTTI. Keep POSIX failures in
    // our own exception hierarchy instead of throwing libc++ system_error.
    const int code = errno;
    throw std::runtime_error(std::string(stage) + ": " + std::strerror(code));
}

class File {
    int fd;
public:
    File(int descriptor, const char* stage) : fd(descriptor) {
        if (fd < 0) ioError(stage);
    }
    File(const File&) = delete;
    File& operator=(const File&) = delete;
    ~File() { if (fd >= 0) ::close(fd); }
    int get() const { return fd; }
    void close(const char* stage = "Closing temporary PNG") {
        int old = fd;
        fd = -1;
        if (::close(old)) ioError(stage);
    }
};

class Destination {
    File directory;
    std::string name;
public:
    explicit Destination(const std::string& path);
    void publish(Grid grid, const Pixels& pixels) const;
};

void verifyPNG(int fd, Grid grid);
void writeAll(int fd, const void* data, size_t length, const char* stage);

} // namespace bgone
