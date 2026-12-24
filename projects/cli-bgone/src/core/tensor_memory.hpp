#pragma once
#include <cstddef>
#include <cstdlib>
#include <limits>
#include <new>
#include <sys/mman.h>

namespace bgone::tensor {

// ORT supplies the size on allocation only. Keep the tensor 64-byte aligned
// and store the matching release information just before it.
struct alignas(64) Header {
    size_t bytes;
};
constexpr size_t mapped = 4 * 1024 * 1024;

inline void* allocate(size_t bytes) noexcept {
    if (bytes > std::numeric_limits<size_t>::max() - sizeof(Header)) return nullptr;
    const size_t length = sizeof(Header) + bytes;
    void* base = nullptr;
    // Darwin can retain gigabytes of freed tensors between predictions.
    // Unmap large buffers immediately. Keep small kernel scratch on the heap.
    if (bytes >= mapped) {
        base = mmap(nullptr, length, PROT_READ | PROT_WRITE, MAP_PRIVATE | MAP_ANON, -1, 0);
        if (base == MAP_FAILED) return nullptr;
    } else if (posix_memalign(&base, alignof(Header), length)) {
        return nullptr;
    }
    return new (base) Header{bytes} + 1;
}

inline void release(void* data) noexcept {
    if (!data) return;
    auto* base = static_cast<Header*>(data) - 1;
    if (base->bytes >= mapped) munmap(base, sizeof(Header) + base->bytes);
    else std::free(base);
}

} // namespace bgone::tensor
