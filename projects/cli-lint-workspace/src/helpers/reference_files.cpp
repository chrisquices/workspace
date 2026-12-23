#include "skill_routing.hpp"
#include <fcntl.h>
#include <unistd.h>
#include <sys/stat.h>
#include <cerrno>

namespace workspace {
bool referenceExists(Path folder, const Path &relative) {
    if (relative.empty() || relative.is_absolute())
        return false;
    for (auto it = relative.begin(); it != relative.end(); ++it) {
        if (*it == ".." || *it == ".")
            return false;
        const auto expected =
            std::next(it) == relative.end() ? fs::file_type::regular : fs::file_type::directory;
        bool found = false;
        for (const auto &entry : fs::directory_iterator(folder)) {
            if (entry.path().filename() != *it)
                continue;
            found = entry.symlink_status().type() == expected &&
                    !(expected == fs::file_type::regular && *it == ".DS_Store");
            break;
        }
        if (!found)
            return false;
        folder /= *it;
    }
    return true;
}

bool emptyReference(const Path &path) {
    if (path.extension() != ".md")
        return fs::file_size(path) == 0;
    struct Reader {
        int fd;
        ~Reader() {
            if (fd >= 0)
                close(fd);
        }
    } file{open(path.c_str(), O_RDONLY | O_NOFOLLOW_ANY | O_NONBLOCK | O_CLOEXEC)};
    struct stat info{};
    if (file.fd < 0 || fstat(file.fd, &info) || !S_ISREG(info.st_mode))
        throw std::runtime_error("Cannot open " + path.string());
    char buffer[8192];
    for (;;) {
        auto n = read(file.fd, buffer, sizeof buffer);
        if (n < 0 && errno == EINTR)
            continue;
        if (n < 0)
            throw std::runtime_error("Cannot read " + path.string());
        if (!n)
            return true;
        if (std::string_view(buffer, n).find_first_not_of(" \r\n\t\f\v") != std::string_view::npos)
            return false;
    }
}
}
