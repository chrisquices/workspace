#include "supervisor.hpp"

namespace supervisor {
bool Supervisor::run() {
    Time stopped{};
    for (;;) {
        if (stopping && !draining) drain(false);
        if (stopped == Time{}) {
            schedule();
            if (draining && processes.empty() && waiting.empty()) {
                publish({{"event","stopped"},{"restart",restart}});
                api.finish();
                stopped = Clock::now();
            }
        }
        if (stopped != Time{} && (!api.pending() || elapsed(stopped) >= 1500)) {
            if (log.value < 0) throw runtime_error("Stopped after losing access to the log.");
            return restart;
        }
        vector<pollfd> watched;
        api.watch(watched);
        for (const auto& p : processes) {
            if (p.output.value >= 0) watched.push_back({p.output.value,POLLIN,0});
            if (p.diagnostics.value >= 0) watched.push_back({p.diagnostics.value,POLLIN,0});
            if (!p.pending.empty()) watched.push_back({p.input.value,POLLOUT,0});
        }
        int count = poll(watched.data(),watched.size(),processes.empty() ? 250 : 50);
        if (count < 0 && errno == EINTR) continue;
        if (count < 0) throw runtime_error("Cannot wait for CLI and client activity.");
        map<int,short> events;
        for (const auto& fd : watched) if (fd.revents) events[fd.fd] = fd.revents;
        for (auto it=processes.begin(); it!=processes.end();) {
            tick(*it,events);
            if (it->pid <= 0) it = processes.erase(it);
            else ++it;
        }
        if (stopping && !draining) drain(false);
        api.handle(events,*this);
        if (launch.mcp && !draining && processes.empty() && waiting.empty() && api.retire(launch.config))
            drain(false);
        if (stopped == Time{} && elapsed(update) >= 1000 && api.subscribed()) {
            update = Clock::now();
            api.broadcast(response(status(true)));
        }
    }
}
}
