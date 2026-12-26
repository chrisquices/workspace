#include "supervisor.hpp"
#include <libproc.h>
#include <mach/mach.h>
#include <mach/mach_time.h>
#include <sys/sysctl.h>
#include <ctime>
#include <cstdio>

namespace supervisor {
string timestamp() {
    using namespace chrono;
    auto now = system_clock::now();
    auto whole = floor<seconds>(now);
    auto clock = system_clock::to_time_t(whole);
    tm utc{};
    gmtime_r(&clock, &utc);
    char bytes[32];
    strftime(bytes, sizeof bytes, "%Y-%m-%dT%H:%M:%S", &utc);
    snprintf(bytes+19,sizeof bytes-19,".%06dZ",int(duration_cast<microseconds>(now-whole).count()));
    return bytes;
}

Json memory() {
    uint64_t total = 0;
    size_t size = sizeof total;
    vm_statistics64_data_t stats{};
    auto host = mach_host_self();
    mach_msg_type_number_t count = HOST_VM_INFO64_COUNT;
    auto status = host_statistics64(host,HOST_VM_INFO64,reinterpret_cast<host_info64_t>(&stats),&count);
    mach_port_deallocate(mach_task_self(),host);
    if (status != KERN_SUCCESS || sysctlbyname("hw.memsize",&total,&size,nullptr,0)) return nullptr;
    uint64_t free = uint64_t(stats.free_count) * vm_page_size;
    uint64_t available = min(total,free + uint64_t(stats.inactive_count) * vm_page_size);
    Json info{{"total_bytes",total},{"free_bytes",free},{"available_bytes",available},
              {"used_bytes",total-available}};
    xsw_usage swap{};
    size = sizeof swap;
    if (!sysctlbyname("vm.swapusage",&swap,&size,nullptr,0)) info["swap_used_bytes"] = swap.xsu_used;
    return info;
}

Json footprint(pid_t pid) {
    rusage_info_v4 stats{};
    if (proc_pid_rusage(pid,RUSAGE_INFO_V4,reinterpret_cast<rusage_info_t*>(&stats))) return nullptr;
    return stats.ri_phys_footprint;
}

// Sample the process and its live helpers. A reused worker starts a fresh accounting window.
void Metrics::sample(pid_t pid, bool fresh) {
    bool initial = started == Time{};
    if (initial) {
        started = Clock::now();
        newProcess = fresh;
    }
    sampled = Clock::now();
    map<pid_t,Usage> current;
    deque<pid_t> remaining{pid};
    uint64_t resident = 0, ticks = 0;
    while (!remaining.empty()) {
        pid_t child = remaining.front();
        remaining.pop_front();
        if (child <= 0 || current.contains(child)) continue;
        rusage_info_v4 stats{};
        if (proc_pid_rusage(child,RUSAGE_INFO_V4,reinterpret_cast<rusage_info_t*>(&stats))) continue;
        Usage value{stats.ri_diskio_bytesread, stats.ri_diskio_byteswritten};
        resident += stats.ri_phys_footprint;
        ticks += stats.ri_user_time + stats.ri_system_time + stats.ri_child_user_time + stats.ri_child_system_time;
        if (child == pid && newProcess) peak = max(peak,stats.ri_lifetime_max_phys_footprint);
        auto it = previous.find(child);
        if (!initial || fresh) {
            Usage before = it == previous.end() ? Usage{} : it->second;
            read += value.read - min(before.read,value.read);
            written += value.written - min(before.written,value.written);
        }
        current.emplace(child,value);
        pid_t children[128]{};
        if (proc_listchildpids(child,children,sizeof children) > 0)
            for (auto nested : children) if (nested > 0) remaining.push_back(nested);
    }
    if (current.empty()) return;
    previous = std::move(current);
    if (initial && !fresh) baseline = ticks;
    if (ticks >= baseline) cpu = max(cpu,ticks-baseline);
    if (!resident) return;
    if (!count++) first = resident;
    last = resident;
    peak = max(peak,last);
    sum += last;
}

Json Metrics::summary() const {
    if (!count) return nullptr;
    static const auto timebase = [] {
        mach_timebase_info_data_t value{};
        mach_timebase_info(&value);
        return double(value.numer) / value.denom;
    }();
    const auto ns = chrono::duration<double,nano>(sampled - started).count();
    return {{"start_ram_bytes",first},{"ram_bytes",last},{"peak_ram_bytes",peak},
            {"average_ram_bytes",uint64_t(sum/count)},{"average_cpu_percent",ns > 0 ? cpu * timebase * 100.0 / ns : 0},
            {"read_bytes",read},{"written_bytes",written}};
}

Json Task::info() const {
    Json row{{"id",id},{"cli",cli},{"priority",priority},{"exclusive",exclusive},{"queued_at",queuedAt},
             {"state",startedAt.empty() ? "queued" : (reason.empty() ? "running" : "stopping")},
             {"percent",percent}};
    if (call) row["tool"] = call->name;
    if (!startedAt.empty()) {
        row["started_at"] = startedAt;
        row["duration_ms"] = elapsed(started);
        row["usage"] = metrics.summary();
    }
    return row;
}
}
