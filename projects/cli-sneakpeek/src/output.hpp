#pragma once

#include "contract.hpp"

#include <cerrno>
#include <csignal>
#include <cstdint>
#include <cstdlib>
#include <filesystem>
#include <optional>
#include <utility>

#include <fcntl.h>
#include <sys/stat.h>
#include <unistd.h>

namespace sneakpeek {

using cli_contract::ErrorId;
using cli_contract::Response;
namespace fs = std::filesystem;

inline volatile std::sig_atomic_t interrupted = 0;

struct Descriptor {
    int fd;
    explicit Descriptor(int value) : fd(value) {}
    Descriptor(const Descriptor&) = delete;
    Descriptor& operator=(const Descriptor&) = delete;
    ~Descriptor() { if (fd >= 0) close(fd); }
};

inline std::optional<Response> check_destination(int directory, const fs::path& path,
                                                 const struct stat& source, bool overwrite) {
    struct stat target{};
    if (fstatat(directory, path.c_str(), &target, AT_SYMLINK_NOFOLLOW) != 0) {
        if (errno == ENOENT) return std::nullopt;
        return Response::failure(ErrorId::OutputFailed, "Cannot inspect the output path.");
    }
    if (!S_ISREG(target.st_mode)) {
        return Response::failure(ErrorId::OutputConflict, "The output path points to a symlink, directory or special file.");
    }
    if (source.st_dev == target.st_dev && source.st_ino == target.st_ino) {
        return Response::failure(ErrorId::OutputConflict, "The output cannot replace the source file.");
    }
    if (!overwrite) return Response::failure(ErrorId::OutputConflict, "The output file already exists.");
    return std::nullopt;
}

inline std::optional<Response> publish(const fs::path& path, const struct stat& source,
                                       bool overwrite, const std::uint8_t* data, std::size_t size) {
    const auto parent = path.has_parent_path() ? path.parent_path() : fs::path(".");
    std::error_code error;
    fs::create_directories(parent, error);
    if (error) return Response::failure(ErrorId::OutputFailed, "Cannot create the output directory.");

    Descriptor directory(open(parent.c_str(), O_RDONLY | O_DIRECTORY | O_CLOEXEC));
    if (directory.fd < 0) return Response::failure(ErrorId::OutputFailed, "Cannot open the output directory.");
    const auto name = path.filename();
    const auto temporary = ".sneakpeek-" + std::to_string(arc4random()) + ".tmp";
    Descriptor file(openat(directory.fd, temporary.c_str(), O_WRONLY | O_CREAT | O_EXCL | O_CLOEXEC, 0600));
    if (file.fd < 0) return Response::failure(ErrorId::OutputFailed, "Cannot stage the output file.");
    struct StagingFile {
        int directory;
        const char* name;
        ~StagingFile() { if (name) unlinkat(directory, name, 0); }
    } staged{directory.fd, temporary.c_str()};

    while (size && !interrupted) {
        const auto written = write(file.fd, data, size);
        if (written < 0 && errno == EINTR) continue;
        if (written <= 0) return Response::failure(ErrorId::OutputFailed, "Cannot write the output file.");
        data += written;
        size -= written;
    }
    if (close(std::exchange(file.fd, -1)) != 0) {
        return Response::failure(ErrorId::OutputFailed, "Cannot finish writing the output file.");
    }

    if (auto conflict = check_destination(directory.fd, name, source, overwrite)) return conflict;
    if (interrupted) return Response::failure(ErrorId::Cancelled, "Preview cancelled.");
    if (renameatx_np(directory.fd, staged.name, directory.fd, name.c_str(), overwrite ? 0 : RENAME_EXCL) != 0) {
        if (errno == EEXIST) return Response::failure(ErrorId::OutputConflict, "The output file already exists.");
        return Response::failure(ErrorId::OutputFailed, "Cannot publish the output file.");
    }
    staged.name = nullptr;
    return std::nullopt;
}

}
