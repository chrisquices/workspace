#include "core.hpp"
#include <mach-o/ldsyms.h>
#include <mach-o/dyld.h>
#include <mach-o/loader.h>
#include <sys/mman.h>
#include <sys/stat.h>
#include <fcntl.h>
#include <unistd.h>

namespace gm {
// Every payload is an independent, page-aligned LC_NOTE inside the signed file.
static const note_command& note(string_view name) {
    const auto& image = _mh_execute_header;
    auto* p = reinterpret_cast<const uint8_t*>(&image + 1);
    const auto* end = p + image.sizeofcmds;
    for (unsigned i=0; i<image.ncmds && end-p >= (ptrdiff_t)sizeof(load_command); ++i) {
        auto* cmd = reinterpret_cast<const load_command*>(p);
        if (cmd->cmdsize < sizeof(*cmd) || cmd->cmdsize > end-p) break;
        if (cmd->cmd == LC_NOTE && cmd->cmdsize == sizeof(note_command)) {
            auto* item = reinterpret_cast<const note_command*>(p);
            if (name == string_view(item->data_owner, strnlen(item->data_owner,16))) return *item;
        }
        p += cmd->cmdsize;
    }
    throw std::runtime_error("Missing embedded resource " + string(name));
}

Resource::Resource(string_view name) {
    const auto& entry = note(name);
    uint32_t size = 0;
    _NSGetExecutablePath(nullptr, &size);
    vector<char> path(size);
    if (_NSGetExecutablePath(path.data(), &size)) throw std::runtime_error("Cannot locate executable");
    int fd = open(path.data(), O_RDONLY | O_CLOEXEC);
    if (fd < 0) throw std::runtime_error("Cannot open executable");
    struct stat st{};
    void* ptr = MAP_FAILED;
    if (fstat(fd,&st)==0 && entry.size && entry.offset <= uint64_t(st.st_size) &&
        entry.size <= st.st_size-entry.offset)
        ptr = mmap(nullptr,entry.size,PROT_READ,MAP_PRIVATE,fd,entry.offset);
    close(fd);
    if (ptr == MAP_FAILED) throw std::runtime_error("Cannot map embedded resource " + string(name));
    bytes = {static_cast<const uint8_t*>(ptr), size_t(entry.size)};
}

Resource::~Resource() { munmap(const_cast<uint8_t*>(bytes.data()), bytes.size()); }
}
