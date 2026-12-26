#include "supervisor.hpp"
#include <charconv>
#include <sys/wait.h>

namespace supervisor {
void Supervisor::line(Process& p, const string& line, bool diagnostic) {
    if (diagnostic) p.tail = line.substr(0,2048);
    if (!p.tool.mcpLaunch.empty()) {
        if (!diagnostic && p.terminating == Time{}) mcpOutput(p,parse(line));
        return;
    }
    if (!p.task || p.terminating != Time{}) return;
    Task& task = *p.task;
    auto progress = [&](int value) {
        value = clamp(value,0,99);
        if (value <= task.percent) return;
        task.percent = value;
        publish({{"event","progress"},{"id",task.id},{"cli",task.cli},{"percent",value}},false);
    };
    if (diagnostic) {
        if (p.warm) return;
        auto start = line.starts_with("Processing ") ? 11u : line.starts_with("\033[2K") ? 4u : 0u;
        int percent;
        auto parsed = from_chars(line.data()+start,line.data()+line.size(),percent);
        if (parsed.ec == errc{} && parsed.ptr != line.data()+line.size() && *parsed.ptr == '%') progress(percent);
        return;
    }

    Json body = parse(line);
    require(body.contains("result") && body.contains("error") && body["error"].is_null() != body["result"].is_null(),
            "The CLI emitted an invalid response.");
    const bool failed = !body["error"].is_null();
    auto& data = body[failed ? "error" : "result"];
    if (p.warm) {
        const string event = text(data,"event");
        if (event == "ready") {
            require(!p.ready,"Unexpected worker ready message.");
            p.ready = true;
            p.send({{"id",task.id},{"options",task.options}});
            return;
        }
        require(p.ready && text(data,"task_id") == task.id,"The worker returned a different task id.");
        if (event == "progress") {
            progress(data.at("percent").get<int>());
            return;
        }
        if (event == "completed") {
            int code = data.at("exit_code").get<int>();
            task.metrics.sample(p.pid);
            finish(task,code ? "failed" : "succeeded",code,code ? task.message : "");
            p.task.reset();
            p.idleSince = Clock::now();
            return;
        }
        require(event == (failed ? "error" : "output"),"Unexpected worker event.");
        if (failed) {
            data.erase("event");
            data.erase("task_id");
        } else {
            auto value = std::move(data.at("data"));
            data = std::move(value);
        }
    }
    if (failed) task.message = text(data,"message");
    if (data.is_object() && data.contains("type") && data["type"] == "progress" &&
        data.contains("done") && data.contains("total") && data.at("total").is_number() &&
        data.at("done").is_number() && data.at("total").get<double>() > 0)
        progress(int(clamp(100.0 * data.at("done").get<double>() / data.at("total").get<double>(),0.0,99.0)));
    task.lastOutput = std::move(body);
    ++task.outputs;
    publish({{"event",failed ? "error" : "output"},{"id",task.id},{"cli",task.cli},{"output",task.lastOutput}});
}

void Supervisor::readOutput(Process& p, bool diagnostic) {
    Fd& stream = diagnostic ? p.diagnostics : p.output;
    string& buffer = diagnostic ? p.errors : p.lines;
    // Bound each turn so one verbose CLI cannot starve other tasks or status requests.
    char bytes[32768];
    for (int i=0; i<32 && stream.value >= 0; ++i) {
        auto count = read(stream.value,bytes,sizeof bytes);
        if (count < 0 && (errno == EAGAIN || errno == EINTR)) break;
        if (count <= 0) stream.reset();
        else {
            if (p.task) p.task->activity = Clock::now();
            buffer.append(bytes,count);
        }
        if (diagnostic && buffer.size() > 65536) buffer.erase(0,buffer.size()-65536);
        require(buffer.size() <= 16*1024*1024,"CLI response exceeded 16 MiB.");
        if (p.probing && p.tool.mcpLaunch.empty() && !diagnostic) continue;
        size_t start = 0;
        while (start < buffer.size()) {
            auto end = buffer.find_first_of(diagnostic ? "\r\n" : "\n",start);
            // A pretty-printed response starts with a brace on its own line.
            if (!diagnostic && end == start+1 && buffer[start] == '{') {
                auto last = buffer.find("\n}\n",end);
                end = last == string::npos ? string::npos : last+2;
            }
            if (end == string::npos) {
                if (stream.value >= 0) break;
                end = buffer.size();
            }
            if (end > start) line(p,buffer.substr(start,end-start),diagnostic);
            start = end+1;
        }
        buffer.erase(0,start);
    }
}

void Supervisor::ended(Process& p, pid_t pid, int status) {
    const bool crashed = WIFSIGNALED(status);
    const int code = crashed ? 128 + WTERMSIG(status) : WEXITSTATUS(status);
    if (p.probing) {
        try {
            require(!code && p.terminating == Time{},p.tail.empty() ? "The CLI failed discovery." : p.tail);
            if (p.tool.mcpLaunch.empty()) {
                p.tool.discover(parse(p.lines),launch.mcp,config.queue);
                if (launch.mcp) probes.push_front(&p.tool);
            } else {
                require(p.ready && p.input.value < 0,"The CLI exited before completing tools/list.");
                registerTools(p.tool);
            }
        } catch (const exception& ex) {
            p.tool.problem = ex.what();
            publish({{"event","unavailable"},{"cli",p.tool.name},{"message",p.tool.problem}});
        }
    } else if (p.task) {
        Task& task = *p.task;
        if (task.reason.empty()) {
            if (crashed) {
                task.reason = "crashed";
                task.message = "CLI terminated by signal " + to_string(WTERMSIG(status)) + ".";
            } else if (p.warm || task.call) {
                task.reason = "failed";
                if (task.message.empty()) task.message = p.tail.empty() ? "CLI exited before producing a complete response." : p.tail;
            } else if (code) {
                task.reason = "failed";
                if (task.message.empty()) task.message = p.tail;
            } else {
                task.reason = "succeeded";
                task.message.clear();
            }
        }
        finish(task,task.reason,code,task.message);
    } else {
        publish({{"event",code ? "worker_failed" : "unloaded"},{"cli",p.tool.name},{"pid",pid},{"exit_code",code}});
    }
}

void Supervisor::tick(Process& p, const map<int,short>& events) {
    siginfo_t info{};
    bool exited = !waitid(P_PID,p.pid,&info,WNOHANG | WEXITED | WNOWAIT) && info.si_pid == p.pid;
    try {
        if (exited || events.contains(p.diagnostics.value)) readOutput(p,true);
        if (exited || events.contains(p.output.value)) readOutput(p,false);
        if (!exited && !p.pending.empty() && events.contains(p.input.value)) p.flush();
    } catch (const exception& ex) {
        p.tail = ex.what();
        p.terminate();
    }
    if (p.terminating != Time{} && p.task && p.task->reason.empty()) {
        p.task->reason = "failed";
        p.task->message = p.tail;
    }
    if (p.task && (exited || elapsed(p.task->metrics.sampled) >= 500)) p.task->metrics.sample(p.pid);
    if (exited) {
        if (p.terminating != Time{}) kill(-p.pid,SIGKILL);
        int status = 0;
        if (waitpid(p.pid,&status,WNOHANG) != p.pid) return;
        ended(p,exchange(p.pid,-1),status);
        return;
    }
    if (p.terminating != Time{}) {
        if (elapsed(p.terminating) >= 2000) kill(-p.pid,SIGKILL);
    } else if ((p.probing || (!p.tool.mcpLaunch.empty() && !p.ready)) && elapsed(p.launched) >= 180000) {
        p.tail = "Timed out checking the CLI contract.";
        p.terminate();
    } else if (p.task) {
        auto& t = *p.task;
        auto now = Clock::now();
        bool timeout = p.tool.timeout && now-t.started >= Seconds(p.tool.timeout);
        bool idle = p.tool.idle && now-t.activity >= Seconds(p.tool.idle);
        if (timeout || idle) {
            t.reason = "timed_out";
            t.message = timeout ? "Task timeout reached." : "Task idle timeout reached.";
            p.terminate();
        }
    } else if (!p.tool.mcpLaunch.empty() && !p.probing && !p.occupied() &&
               (draining || !p.pageClient || !api.findClient(p.pageClient))) {
        if (p.input.value >= 0) {
            p.input.reset();
            p.terminating = Clock::now();
        }
    }
}
}
