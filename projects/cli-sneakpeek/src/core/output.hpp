#pragma once

#include "contract.hpp"

#include <cerrno>
#include <csignal>
#include <cstdint>
#include <cstdlib>
#include <filesystem>
#include <optional>
#include <set>
#include <utility>
#include <vector>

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
                                                 const struct stat& source, bool overwrite,
                                                 struct stat* existing = nullptr) {
    struct stat target{};
    if (fstatat(directory, path.c_str(), &target, AT_SYMLINK_NOFOLLOW) != 0) {
        if (errno == ENOENT) return std::nullopt;
        return Response::failure(ErrorId::OutputFailed, "Cannot inspect output " + path.string() + ".");
    }
    if (!S_ISREG(target.st_mode)) {
        return Response::failure(ErrorId::OutputConflict, "Output " + path.string() +
                                 " is a symlink, directory or special file.");
    }
    if (source.st_dev == target.st_dev && source.st_ino == target.st_ino) {
        return Response::failure(ErrorId::OutputConflict, "Output " + path.string() + " would replace the source file.");
    }
    if (!overwrite) return Response::failure(ErrorId::OutputConflict, "Output already exists at " + path.string() + ".");
    if (existing) *existing = target;
    return std::nullopt;
}

// Stage sibling outputs on their destination volume. For a multi-file preview,
// keep replaced files under the temporary names until the index is installed.
class OutputFiles {
    struct File {
        fs::path name;
        std::string temporary;
        ino_t staged = 0;
        bool replace = false;
    };

    const struct stat& source;
    bool overwrite;
    Descriptor directory{-1};
    std::vector<File> files;

    bool rollback(std::size_t installed) {
        bool restored = true;
        while (installed) {
            auto& file = files[--installed];
            struct stat current{};
            const int dir = directory.fd;
            // Never remove a file another process installed in the meantime.
            const bool ours = fstatat(dir, file.name.c_str(), &current, AT_SYMLINK_NOFOLLOW) == 0 &&
                              current.st_ino == file.staged;
            if (!ours || renameatx_np(dir, file.name.c_str(), dir, file.temporary.c_str(),
                                      file.replace ? RENAME_SWAP : RENAME_EXCL) != 0) {
                // Leave any original under its temporary name for recovery.
                file.temporary.clear();
                restored = false;
            }
        }
        return restored;
    }

public:
    struct Writer {
        int fd;
        std::size_t size = 0;
        off_t position = 0;

        off_t seek(off_t offset, int origin) {
            const auto result = lseek(fd, offset, origin);
            if (result >= 0) position = result;
            return result;
        }

        int write_bytes(const void* bytes, std::size_t count) {
            auto* data = static_cast<const std::uint8_t*>(bytes);
            while (count && !interrupted) {
                const auto written = write(fd, data, count);
                if (written < 0 && errno == EINTR) continue;
                if (written <= 0) return written < 0 ? errno : EIO;
                data += written;
                count -= written;
                position += written;
                if (static_cast<std::size_t>(position) > size) size = position;
            }
            return interrupted ? EINTR : 0;
        }

        std::optional<Response> append(const void* bytes, std::size_t count) {
            const int status = write_bytes(bytes, count);
            if (interrupted) return Response::failure(ErrorId::Cancelled, "Preview cancelled.");
            if (status) return Response::failure(ErrorId::OutputFailed, "Cannot write the output file.");
            return std::nullopt;
        }

        std::optional<Response> reset() {
            if (size && (ftruncate(fd, 0) != 0 || seek(0, SEEK_SET) < 0)) {
                return Response::failure(ErrorId::OutputFailed, "Cannot restart the staged output.");
            }
            size = 0;
            return std::nullopt;
        }
    };

    OutputFiles(const struct stat& source, bool overwrite) : source(source), overwrite(overwrite) {}
    ~OutputFiles() {
        for (const auto& file : files) {
            if (!file.temporary.empty()) unlinkat(directory.fd, file.temporary.c_str(), 0);
        }
    }

    std::optional<Response> open(const fs::path& parent) {
        std::error_code error;
        const auto folder = parent.empty() ? fs::path(".") : parent;
        fs::create_directories(folder, error);
        if (error) return Response::failure(ErrorId::OutputFailed, "Cannot create the output directory.");
        directory.fd = ::open(folder.c_str(), O_RDONLY | O_DIRECTORY | O_CLOEXEC);
        if (directory.fd < 0) return Response::failure(ErrorId::OutputFailed, "Cannot open the output directory.");
        return std::nullopt;
    }

    std::optional<Response> stage(const fs::path& name, const std::uint8_t* data, std::size_t size) {
        return stage(name, [&](Writer& writer) { return writer.append(data, size); });
    }

    template<class Produce>
    std::optional<Response> stage(const fs::path& name, Produce produce) {
        if (name.has_parent_path() || name.empty()) {
            return Response::failure(ErrorId::OutputFailed, "Expected an output filename.");
        }
        if (auto conflict = check_destination(directory.fd, name, source, overwrite)) return conflict;
        auto temporary = ".sneakpeek-" + std::to_string(arc4random()) + ".tmp";
        files.push_back({name, {}});
        auto& output = files.back();
        Descriptor file(openat(directory.fd, temporary.c_str(), O_WRONLY | O_CREAT | O_EXCL | O_CLOEXEC, 0600));
        if (file.fd < 0) return Response::failure(ErrorId::OutputFailed, "Cannot stage the output file.");
        output.temporary = std::move(temporary);
        Writer writer{file.fd};
        if (auto error = produce(writer)) return error;
        if (interrupted) return Response::failure(ErrorId::Cancelled, "Preview cancelled.");
        struct stat info{};
        if (fstat(file.fd, &info) != 0 || static_cast<std::size_t>(info.st_size) != writer.size ||
            close(std::exchange(file.fd, -1)) != 0) {
            return Response::failure(ErrorId::OutputFailed, "Cannot finish writing " + name.string() + ".");
        }
        output.staged = info.st_ino;
        return std::nullopt;
    }

    std::optional<Response> publish() {
        std::set<ino_t> existing;
        for (auto& file : files) {
            if (interrupted) return Response::failure(ErrorId::Cancelled, "Preview cancelled.");
            struct stat target{};
            if (auto error = check_destination(directory.fd, file.name, source, overwrite, &target)) return error;
            file.replace = S_ISREG(target.st_mode);
            if (file.replace && !existing.insert(target.st_ino).second) {
                return Response::failure(ErrorId::OutputConflict, "Two output paths point to the same file.");
            }
        }

        std::size_t installed = 0;
        for (auto& file : files) {
            const unsigned replace = files.size() == 1 ? 0 : RENAME_SWAP;
            const unsigned flags = file.replace ? replace : RENAME_EXCL;
            if (interrupted || renameatx_np(directory.fd, file.temporary.c_str(), directory.fd,
                                            file.name.c_str(), flags) != 0) {
                const int reason = errno;
                if (!rollback(installed)) {
                    return Response::failure(ErrorId::OutputFailed, "Cannot restore all previous outputs. "
                                             "Check the output directory for .sneakpeek-*.tmp backups.");
                }
                if (interrupted) return Response::failure(ErrorId::Cancelled, "Preview cancelled.");
                if (reason == EEXIST) {
                    return Response::failure(ErrorId::OutputConflict, "Output already exists at " + file.name.string() + ".");
                }
                return Response::failure(ErrorId::OutputFailed, "Cannot publish " + file.name.string() + ".");
            }
            ++installed;
        }
        for (auto& file : files) {
            if (!file.replace || files.size() == 1) file.temporary.clear();
        }
        return std::nullopt;
    }
};

inline std::optional<Response> publish(const fs::path& path, const struct stat& source,
                                       bool overwrite, const std::uint8_t* data, std::size_t size) {
    OutputFiles files(source, overwrite);
    if (auto error = files.open(path.parent_path())) return error;
    if (auto error = files.stage(path.filename(), data, size)) return error;
    return files.publish();
}

}
