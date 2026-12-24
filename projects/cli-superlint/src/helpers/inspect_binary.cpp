#include "project.hpp"
#include <llvm/Object/MachOUniversal.h>
#include <llvm/Object/MachO.h>

namespace cli {
using namespace llvm::object;
namespace mo = llvm::MachO;
static Slice inspect(const MachOObjectFile &image) {
    Slice s;
    auto &header = image.getHeader();
    s.arch = image.getArchTriple().getArchName().str();
    s.arm = header.cputype == mo::CPU_TYPE_ARM64 && header.filetype == mo::MH_EXECUTE;
    s.pie = header.flags & mo::MH_PIE;
    s.stack = header.flags & mo::MH_ALLOW_STACK_EXECUTION;
    bool other = false;
    for (auto &lc : image.load_commands()) {
        auto path = [&](uint32_t offset) {
            if (offset >= lc.C.cmdsize)
                throw Invalid("Invalid Mach-O path offset.");
            auto value = string(lc.Ptr + offset, strnlen(lc.Ptr + offset, lc.C.cmdsize - offset));
            if (value.size() == lc.C.cmdsize - offset)
                throw Invalid("Unterminated Mach-O path.");
            if (value.empty())
                throw Invalid("Empty Mach-O path.");
            return value;
        };
        switch (lc.C.cmd) {
        case mo::LC_BUILD_VERSION:
            if (image.getBuildVersionLoadCommand(lc).platform == mo::PLATFORM_MACOS)
                s.mac = true;
            else
                other = true;
            break;
        case mo::LC_VERSION_MIN_MACOSX:
            s.mac = true;
            break;
        case mo::LC_VERSION_MIN_IPHONEOS:
        case mo::LC_VERSION_MIN_TVOS:
        case mo::LC_VERSION_MIN_WATCHOS:
            other = true;
            break;
        case mo::LC_DYLD_ENVIRONMENT:
            s.environment = true;
            break;
        case mo::LC_RPATH:
            s.search.push_back(path(image.getRpathCommand(lc).path));
            break;
        case mo::LC_LOAD_DYLIB:
        case mo::LC_LOAD_WEAK_DYLIB:
        case mo::LC_REEXPORT_DYLIB:
        case mo::LC_LAZY_LOAD_DYLIB:
        case mo::LC_LOAD_UPWARD_DYLIB:
            s.libraries.push_back(path(image.getDylibIDLoadCommand(lc).dylib.name));
            break;
        case mo::LC_SEGMENT:
        case mo::LC_SEGMENT_64: {
            auto segment = [&](auto seg) {
                if ((seg.initprot & 6) == 6)
                    s.writable.emplace_back(seg.segname, strnlen(seg.segname, 16));
            };
            if (lc.C.cmd == mo::LC_SEGMENT)
                segment(image.getSegmentLoadCommand(lc));
            else
                segment(image.getSegment64LoadCommand(lc));
            break;
        }
        }
    }
    s.mac = s.mac && !other;
    return s;
}
vector<Slice> inspectBinary(const Path &binary) {
    auto input = createBinary(binary.string());
    if (!input)
        throw Invalid(llvm::toString(input.takeError()));
    auto *object = input->getBinary();
    vector<Slice> result;
    if (auto *thin = llvm::dyn_cast<MachOObjectFile>(object))
        result.push_back(inspect(*thin));
    if (auto *fat = llvm::dyn_cast<MachOUniversalBinary>(object)) {
        for (auto arch : fat->objects()) {
            auto slice = arch.getAsObjectFile();
            if (!slice)
                throw Invalid(llvm::toString(slice.takeError()));
            result.push_back(inspect(**slice));
        }
    }
    if (result.empty())
        throw Invalid("Expected a Mach-O executable.");
    return result;
}
}
