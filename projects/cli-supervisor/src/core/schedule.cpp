#include "supervisor.hpp"

namespace supervisor {
void Supervisor::probe() {
    while (!probes.empty()) {
        auto& tool = *probes.front();
        probes.pop_front();
        auto& p = processes.emplace_back(tool);
        p.probing = true;
        try {
            if (tool.mcpLaunch.empty()) p.spawn({"--describe"},false);
            else p.launchMcp();
            return;
        } catch (const exception& ex) {
            tool.problem = ex.what();
            publish({{"event","unavailable"},{"cli",tool.name},{"message",tool.problem}});
            processes.pop_back();
        }
    }
    ready = true;
    publish({{"event","ready"},{"log",logPath},{"transport",launch.transport()}});
    if (launch.mcp) api.sendLists(catalog);
}

void Supervisor::schedule() {
    if (!ready) {
        if (!draining && processes.empty()) probe();
        return;
    }
    // An exclusive request drains every active slot before any more regular jobs can start.
    auto exclusive = find_if(waiting.begin(),waiting.end(),[](const Task& t){return t.exclusive;});
    if (exclusive != waiting.end()) {
        if (dispatch(*exclusive)) waiting.erase(exclusive);
        return;
    }
    for (int rank = 3; rank >= 1 && !waiting.empty(); --rank) {
        set<string> blocked;
        for (auto it=waiting.begin(); it!=waiting.end();) {
            if (priorityRank(it->priority) != rank || blocked.contains(it->cli)) { ++it; continue; }
            if (dispatch(*it)) it = waiting.erase(it);
            else { blocked.insert(it->cli); ++it; }
        }
    }
}

bool Supervisor::dispatch(Task& task) {
    auto& tool = config.tools.at(task.cli);
    Process* reusable = nullptr;
    int workers = 0, instances = 0, occupied = 0;
    for (auto& p : processes) {
        const bool reuse = &p.tool == &tool && p.reusable(task);
        if (reuse) reusable = &p;
        if (!p.occupied()) continue;
        ++occupied;
        if (p.tool.mode != "session") ++workers;
        if (&p.tool == &tool) ++instances;
        if (p.exclusive && !reuse) return false;
    }
    const bool reserved = reusable && reusable->occupied();
    if (task.exclusive && occupied > int(reserved)) return false;
    if (!reserved && (instances >= tool.workers || (tool.mode != "session" && workers >= config.limit))) return false;
    if (!config.queue) recordSubmission(task);
    if (reusable) {
        start(*reusable,std::move(task));
        return true;
    }
    auto& p = processes.emplace_back(tool);
    p.warm = config.queue && tool.mode == "worker";
    try {
        if (task.call) p.launchMcp();
        else if (p.warm) p.spawn({"--worker","true","--idle-timeout-seconds",to_string(tool.workerIdleTimeout)},true);
        else p.spawn(task.arguments,tool.mode == "session");
    } catch (const exception& ex) {
        processes.pop_back();
        finish(task,"failed",1,ex.what());
        return true;
    }
    start(p,std::move(task));
    return true;
}

void Supervisor::start(Process& p, Task&& task) {
    p.exclusive = task.exclusive;
    try {
        p.assign(std::move(task));
    } catch (const Failure& ex) {
        p.task->reason = "failed";
        p.task->message = ex.what();
        p.terminate();
        return;
    }
    auto event = p.task->info();
    event["event"] = "started";
    event["pid"] = p.pid;
    event["reused"] = p.ready;
    publish(std::move(event));
}

void Supervisor::finish(Task& task, string state, int code, string message, Json reply) {
    if (state == "succeeded") task.percent = 100;
    auto summary = task.info();
    summary["state"] = state;
    summary["ended_at"] = timestamp();
    summary["exit_code"] = task.startedAt.empty() ? Json(nullptr) : Json(code);
    summary["outputs"] = task.outputs;
    if (!message.empty()) summary["message"] = message;
    auto event = summary;
    event["event"] = "finished";
    event["memory"] = memory();
    publish(std::move(event));
    if (config.tools.at(task.cli).notify)
        publish({{"event","notification"},{"id",task.id},{"cli",task.cli},{"state",state}});
    if (task.call) mcpFinish(task,state,message,std::move(reply));
    // The log retains all outputs. Bound the in-memory history even for large vectors.
    size_t bytes = task.lastOutput.dump().size();
    recentBytes += bytes;
    recent.push_front({std::move(summary),std::move(task.lastOutput),bytes});
    while (recent.size() > 100 || (recent.size() > 1 && recentBytes > 8*1024*1024)) {
        recentBytes -= recent.back().bytes;
        recent.pop_back();
    }
}
}
