#include "supervisor.hpp"
#include <fcntl.h>
#include <sys/stat.h>

namespace supervisor {
Supervisor::Supervisor(const Launch& input) :
    launch(input), config(readConfig(input.config),input.config.parent_path()),
    saved(config.data), api(input,config.origin) {
    privateDirectory(config.logs);
    logPath = (config.logs / (timestamp()+"-"+to_string(getpid())+".jsonl")).string();
    log.reset(open(logPath.c_str(),O_WRONLY | O_CREAT | O_APPEND | O_EXCL | O_CLOEXEC,0600));
    if (log.value < 0) throw runtime_error("Cannot create the supervisor log.");
    for (auto& [name,tool] : config.tools) if (tool.enabled) probes.push_back(&tool);
    if (launch.mcp) mcpControls();
    publish({{"event","starting"},{"transport",launch.transport()}});
}

void Supervisor::publish(Json event, bool record) {
    event["timestamp"] = timestamp();
    event["user_id"] = launch.user;
    if (record && log.value >= 0) {
        try {
            writeAll(log.value,event.dump(-1,' ',false,Json::error_handler_t::replace) + '\n');
        } catch (const runtime_error& ex) {
            if (!ready) throw;
            log.reset();
            auto failure = error("log-failed",ex.what());
            report(failure);
            api.broadcast(failure);
            drain(false);
        }
    }
    api.broadcast(response(event));
    if (event["event"] == "ready" || event["event"] == "stopped") report(response(std::move(event)));
}

Json Supervisor::status(bool live) const {
    Json tools = Json::object(), tasks = Json::array(), history = Json::array();
    size_t workers = 0, sessions = 0;
    for (const auto& [name,tool] : config.tools) {
        tools[name] = {{"enabled",tool.enabled},{"available",tool.available},{"mode",tool.mode},
            {"workers",tool.workers},{"instances",Json::array()},{"running",0},{"queued",0}};
        if (!tool.problem.empty()) tools[name]["error"] = tool.problem;
    }
    for (const auto& p : processes) {
        if (p.probing || !p.occupied()) continue;
        auto& tool = tools.at(p.tool.name);
        if (p.tool.mode == "session") ++sessions;
        else ++workers;
        Json instance{{"pid",p.pid},{"state",p.task ? "running" : "idle"}};
        if (p.task) {
            instance["id"] = p.task->id;
            instance["ram_bytes"] = p.task->metrics.last;
            tool["running"] = tool["running"].get<int>()+1;
            tasks.push_back(p.task->info());
        } else if (p.warm) {
            instance["idle_ms"] = elapsed(p.idleSince);
            instance["ram_bytes"] = footprint(p.pid);
        }
        if (p.terminating != Time{}) instance["state"] = "stopping";
        tool["instances"].push_back(std::move(instance));
    }
    for (const auto& task : waiting) {
        auto& count = tools.at(task.cli)["queued"];
        count = count.get<int>()+1;
        if (!live) tasks.push_back(task.info());
    }
    Json result{{"event",live ? "metrics" : "status"},{"timestamp",timestamp()},{"user_id",launch.user},
            {"state",draining ? (restart ? "restarting" : "shutting_down") : ready ? "ready" : "starting"},
            {"queue",config.queue},{"max_workers",config.limit},
            {"workers",workers},{"sessions",sessions},{"queued",waiting.size()},
            {"memory",memory()},{"clis",std::move(tools)},{"tasks",std::move(tasks)},
            {"restart_required",saved != config.data}};
    if (!live) {
        for (const auto& item : recent) history.push_back(item.summary);
        result["recent"] = std::move(history);
        result["log"] = logPath;
    }
    return result;
}

void Supervisor::drain(bool relaunch) {
    if (draining) return;
    draining = true;
    restart = relaunch;
    probes.clear();
    for (auto& p : processes) if (p.probing) p.terminate();
    publish({{"event","draining"},{"restart",restart}});
}

Json Supervisor::command(const Json& request) {
    const auto op = text(request,"operation");
    if (op == "submit") return submit(request);
    if (op == "configure") {
        fields(request,{"operation","config"});
        if (draining) throw Failure("draining","Wait until Supervisor restarts to change settings.");
        require(request.contains("config"),"Supply a complete config.");
        Config next(request.at("config"),launch.config.parent_path());
        saveConfig(launch.config,next.data);
        saved = nlohmann::json(next.data) == nlohmann::json(config.data) ? config.data : std::move(next.data);
        publish({{"event","configured"},{"restart_required",saved != config.data}});
        return {{"restart_required",saved != config.data}};
    }
    if (op == "status" || op == "config" || op == "shutdown" || op == "restart") {
        fields(request,{"operation"});
        if (op == "status") return status();
        if (op == "config") return {{"config",saved},{"restart_required",saved != config.data}};
        if (draining && restart != (op == "restart")) throw Failure("draining","Supervisor is already draining.");
        if (op == "restart" && !draining) {
            Config next(readConfig(launch.config),launch.config.parent_path());
            privateDirectory(next.logs);
        }
        drain(op == "restart");
        return {{"state","draining"},{"restart",restart}};
    }
    if (op == "priority") fields(request,{"operation","id","priority"});
    else if (op == "input") fields(request,{"operation","id","data"});
    else if (op == "cancel" || op == "task") fields(request,{"operation","id"});
    else throw Failure("unknown-operation","Unknown supervisor operation.");
    const auto id = text(request,"id");
    for (auto it=waiting.begin(); it!=waiting.end(); ++it) {
        if (it->id != id) continue;
        if (op == "task") return it->info();
        if (op == "cancel") {
            finish(*it,"cancelled",0);
            waiting.erase(it);
            return recent.front().summary;
        }
        require(op == "priority","Wait for the session to start before sending input.");
        auto priority = text(request,"priority");
        priorityRank(priority);
        it->priority = priority;
        publish({{"event","priority"},{"id",id},{"cli",it->cli},{"priority",priority}});
        return it->info();
    }
    for (auto& p : processes) {
        if (!p.task || p.task->id != id) continue;
        auto& task = *p.task;
        if (op == "task") {
            auto info = task.info();
            if (!task.lastOutput.is_null()) info["last_output"] = task.lastOutput;
            return info;
        }
        if (op == "cancel") {
            if (task.reason.empty()) task.reason = "cancelled";
            p.terminate();
            return task.info();
        }
        require(op == "input" && p.tool.mode == "session","Only running sessions accept input. Only queued tasks can change priority.");
        require(request.contains("data") && request.at("data").is_object(), "Send a session command as data.");
        p.send(request.at("data"));
        task.activity = Clock::now();
        publish({{"event","input"},{"id",id},{"cli",task.cli},{"data",request.at("data")}});
        return {{"id",id},{"sent",true}};
    }
    if (op == "task") {
        for (const auto& item : recent) {
            if (item.summary.at("id") != id) continue;
            auto result = item.summary;
            if (!item.lastOutput.is_null()) result["last_output"] = item.lastOutput;
            return result;
        }
    }
    throw Failure("not-found","No matching task for this operation.");
}

Json Supervisor::submit(const Json& request, optional<McpCall> call) {
    if (draining) throw Failure("draining",restart ? "Supervisor is restarting. Submit again after ready." :
                                      "Supervisor is shutting down. Start it again before submitting new tasks.");
    if (!ready) throw Failure("starting","Wait for Supervisor to finish checking the enabled CLIs.");
    fields(request,{"operation","id","cli","options","priority","exclusive"});
    Task task;
    task.id = text(request,"id");
    require(task.id.size() <= 512,"Use a task id of at most 512 bytes.");
    task.cli = text(request,"cli");
    if (!config.tools.contains(task.cli)) throw Failure("unknown-cli","No CLI is configured under that name.");
    auto& tool = config.tools.at(task.cli);
    if (!tool.enabled) throw Failure("disabled",task.cli + " is disabled.");
    if (!tool.available) throw Failure("unavailable",tool.problem);
    if (any_of(processes.begin(),processes.end(),[&](const auto& p){return p.task && p.task->id == task.id;}) ||
        any_of(waiting.begin(),waiting.end(),[&](const auto& t){return t.id == task.id;}) ||
        any_of(recent.begin(),recent.end(),[&](const auto& i){return i.summary.at("id") == task.id;}))
        throw Failure("duplicate-id","This task id is already in use.");
    task.priority = request.contains("priority") ? text(request,"priority") : tool.priority;
    priorityRank(task.priority);
    require(!request.contains("exclusive") || request.at("exclusive").is_boolean(),"Use a boolean for exclusive.");
    task.exclusive = tool.exclusive || request.value("exclusive",false);
    require(request.contains("options"),"Supply the CLI flags in options.");
    task.options = request.at("options");
    task.call = std::move(call);
    if (!task.call) task.arguments = tool.arguments(task.options);
    if (!task.call && tool.mode == "worker" && config.queue)
        require(Json{{"id",task.id},{"options",task.options}}.dump().size() <= 65536,"Worker requests cannot exceed 64 KiB.");
    task.queuedAt = timestamp();
    auto item = task.info();
    if (config.queue) {
        recordSubmission(task);
        waiting.push_back(std::move(task));
    } else {
        if (!dispatch(task)) throw Failure("busy","Queueing is off. Wait for a free slot before trying again.");
        item["state"] = "accepted";
    }
    return item;
}

void Supervisor::recordSubmission(const Task& task) {
    auto event = task.info();
    if (!config.queue) event["state"] = "accepted";
    event["event"] = config.queue ? "queued" : "accepted";
    event["options"] = task.options;
    if (task.options.contains("input") && task.options.at("input").is_string()) {
        struct stat st{};
        if (!stat(task.options.at("input").get_ref<const string&>().c_str(),&st)) {
            event["input"] = {{"bytes",st.st_size},{"modified_unix",st.st_mtime},
                              {"directory",bool(S_ISDIR(st.st_mode))}};
        }
    }
    publish(std::move(event));
}
}
