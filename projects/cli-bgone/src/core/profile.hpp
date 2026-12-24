#pragma once
#ifdef BGONE_PROFILE
#include <chrono>
#include <cstdio>
#include <mach/mach.h>
namespace bgone {
inline void mark(const char* label, size_t tile = 0) {
    using Clock = std::chrono::steady_clock;
    static const auto start = Clock::now();
    task_vm_info_data_t info{};
    mach_msg_type_number_t count = TASK_VM_INFO_COUNT;
    if (task_info(mach_task_self(), TASK_VM_INFO, reinterpret_cast<task_info_t>(&info), &count)
            != KERN_SUCCESS || count < TASK_VM_INFO_REV3_COUNT) {
        std::fprintf(stderr, "Cannot read process memory counters.\n");
        return;
    }
    // The high-water marks catch short-lived allocations between samples.
    std::fprintf(stderr, "@ %.6f %llu %llu %zu %s\t%llu %lld\n",
                 std::chrono::duration<double>(Clock::now() - start).count(),
                 static_cast<unsigned long long>(info.resident_size),
                 static_cast<unsigned long long>(info.phys_footprint), tile, label,
                 static_cast<unsigned long long>(info.resident_size_peak),
                 static_cast<long long>(info.ledger_phys_footprint_peak));
}
}
#else
namespace bgone { inline void mark(const char*, size_t = 0) {} }
#endif
