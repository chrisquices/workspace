#include "io.hpp"
#include "profile.hpp"
#include <arpa/inet.h>
#include <cstdio>
#include <cstring>
#include <fcntl.h>
#include <filesystem>
#include <sys/stat.h>
#include <zlib.h>

namespace bgone {
using std::runtime_error;
using std::string;

void writeAll(int fd, const void* data, size_t length, const char* stage) {
    auto p = static_cast<const uint8_t*>(data);
    while (length) {
        const auto n = write(fd, p, length);
        if (n < 0 && errno == EINTR) { checkpoint(); continue; }
        if (n < 0) ioError(stage);
        if (!n) throw runtime_error(string(stage) + ": short write.");
        length -= n;
        p += n;
    }
}

namespace {

int openParent(const std::filesystem::path& target) {
    if (strcasecmp(target.extension().c_str(), ".png"))
        throw runtime_error("Output path must end in .png.");
    const auto parent = target.has_parent_path() ? target.parent_path() : std::filesystem::path(".");
    return open(parent.c_str(), O_SEARCH | O_CLOEXEC);
}

void chunk(int fd, const char* type, const uint8_t* data, uint32_t size) {
    const uint32_t length = htonl(size);
    uLong crc = crc32(0, reinterpret_cast<const Bytef*>(type), 4);
    if (size) crc = crc32(crc, data, size);
    const uint32_t checksum = htonl(uint32_t(crc));
    writeAll(fd, &length, 4, "Writing PNG length");
    writeAll(fd, type, 4, "Writing PNG type");
    writeAll(fd, data, size, "Writing PNG data");
    writeAll(fd, &checksum, 4, "Writing PNG checksum");
}

// Encode straight bytes directly. No premultiplied bitmap or metadata dictionary
// intervenes between composition and the PNG scanlines.
void encode(int fd, Grid grid, const Pixels& pixels) {
    if (pixels.size() != grid.count()) throw runtime_error("Invalid PNG raster size.");
    writeAll(fd, "\x89PNG\r\n\x1a\n", 8, "Writing PNG signature");
    const uint32_t dimensions[] = {htonl(grid.width), htonl(grid.height)};
    uint8_t header[13]{};
    std::memcpy(header, dimensions, 8);
    header[8] = 8;
    header[9] = 6; // truecolor with alpha
    chunk(fd, "IHDR", header, sizeof(header));
    const uint8_t intent = 0;
    chunk(fd, "sRGB", &intent, 1);
    std::vector<uint8_t> row(1 + size_t(grid.width) * sizeof(Pixel));
    row[0] = 1; // Sub filter
    uint8_t block[65536];
    z_stream z{};
    if (deflateInit(&z, Z_BEST_SPEED) != Z_OK) throw runtime_error("PNG encoder initialization failed.");
    int status = Z_OK;
    try {
        for (int y = 0; y < grid.height; ++y) {
            checkpoint();
            auto p = reinterpret_cast<const uint8_t*>(&pixels[grid.index(0, y)]);
            std::memcpy(row.data() + 1, p, 4);
            for (size_t i = 4; i < row.size() - 1; ++i) row[i+1] = p[i] - p[i-4];
            z.next_in = row.data();
            z.avail_in = uInt(row.size());
            const bool last = y + 1 == grid.height;
            do {
                z.next_out = block;
                z.avail_out = sizeof(block);
                status = deflate(&z, last ? Z_FINISH : Z_NO_FLUSH);
                if (status != Z_OK && status != Z_STREAM_END)
                    throw runtime_error(string("PNG encoding failed: ") + zError(status));
                const auto bytes = uint32_t(sizeof(block) - z.avail_out);
                if (bytes) chunk(fd, "IDAT", block, bytes);
            } while (z.avail_in || (last && status != Z_STREAM_END));
        }
    } catch (...) {
        deflateEnd(&z);
        throw;
    }
    if (deflateEnd(&z) != Z_OK || status != Z_STREAM_END) throw runtime_error("Incomplete PNG stream.");
    chunk(fd, "IEND", nullptr, 0);
}

struct Temporary {
    int dir;
    const char* name;
    struct stat identity{};
    bool committed = false;

    bool owned() const {
        struct stat current{};
        return !fstatat(dir, name, &current, AT_SYMLINK_NOFOLLOW) &&
               current.st_dev == identity.st_dev && current.st_ino == identity.st_ino;
    }
    ~Temporary() {
        if (!committed && owned() && unlinkat(dir, name, 0))
            std::fprintf(stderr, "Error: Removing temporary PNG: %s\n", std::strerror(errno));
    }
};

} // namespace

Destination::Destination(const string& path)
    : directory(openParent(path), "Opening output directory"), name(std::filesystem::path(path).filename()) {
    struct stat info{};
    if (!fstatat(directory.get(), name.c_str(), &info, AT_SYMLINK_NOFOLLOW))
        throw runtime_error("Output already exists.");
    if (errno != ENOENT) ioError("Checking output path");
    if (faccessat(directory.get(), ".", W_OK | X_OK, 0)) ioError("Checking output directory");
}

void Destination::publish(Grid grid, const Pixels& pixels) const {
    checkpoint();
    const int dir = directory.get();
    char scratch[64];
    std::snprintf(scratch, sizeof(scratch), ".bgone-%08x%08x%08x%08x.tmp",
                  arc4random(), arc4random(), arc4random(), arc4random());
    File file(openat(dir, scratch, O_RDWR | O_CREAT | O_EXCL | O_CLOEXEC | O_NOFOLLOW, 0600),
              "Creating temporary PNG");
    Temporary temp{dir, scratch};
    if (fstat(file.get(), &temp.identity)) ioError("Inspecting temporary PNG");
    encode(file.get(), grid, pixels);
    if (fsync(file.get())) ioError("Flushing temporary PNG");
    mark("encode");
    verifyPNG(file.get(), grid);
    file.close();
    mark("verify");
    if (!temp.owned()) throw runtime_error("Temporary file changed before publication.");
    checkpoint();
    if (renameatx_np(dir, scratch, dir, name.c_str(), RENAME_EXCL)) {
        if (errno == EEXIST) throw runtime_error("Output already exists.");
        ioError("Publishing PNG exclusively");
    }
    temp.committed = true;
}

} // namespace bgone
