#include "supervisor.hpp"

namespace supervisor {
void Process::launchMcp() {
    spawn(tool.mcpLaunch,true);
    send({{"jsonrpc","2.0"},{"id","init"},{"method","initialize"},
          {"params",{{"protocolVersion","2025-11-25"},{"capabilities",Json::object()},
                     {"clientInfo",{{"name","supervisor"},{"version","local"}}}}}});
}

void Process::callMcp() {
    const auto& call = *task->call;
    Json request{{"jsonrpc","2.0"},{"id",task->id},{"method","tools/call"},
        {"params",{{"name",call.name},{"arguments",task->options},{"_meta",{{"progressToken",task->id}}}}}};
    require(request.dump().size() <= 65536,"Forwarded MCP request exceeds 64 KiB.");
    send(request);
}

void Supervisor::mcpOutput(Process& p, const Json& message) {
    require(message.at("jsonrpc") == "2.0","Invalid MCP response.");
    if (message.contains("method")) {
        if (message.at("method") != "notifications/progress" || !p.task) return;
        auto& task = *p.task;
        auto params = message.at("params");
        require(params.at("progressToken") == task.id && params.at("progress").is_number(),
                "Invalid MCP progress notification.");
        const double total = params.value("total",100.0);
        if (total > 0) {
            int percent = int(clamp(params.at("progress").get<double>() * 100 / total,0.0,99.0));
            task.percent = max(task.percent,percent);
        }
        if (task.call->token.is_null()) return;
        if (auto* client = api.findClient(task.call->client)) {
            params["progressToken"] = task.call->token;
            client->push({{"jsonrpc","2.0"},{"method","notifications/progress"},{"params",std::move(params)}},false);
        }
        return;
    }
    if (message.contains("error")) throw Failure("mcp-error",text(message.at("error"),"message"));
    const auto& id = message.at("id");
    const auto& reply = message.at("result");
    if (!p.ready) {
        require(id == "init" && reply.at("capabilities").contains("tools"),"MCP tool support is missing.");
        p.send({{"jsonrpc","2.0"},{"method","notifications/initialized"}});
        p.ready = true;
        if (!p.probing) return p.callMcp();
        return p.send({{"jsonrpc","2.0"},{"id",0},{"method","tools/list"},{"params",Json::object()}});
    }
    if (p.probing) {
        require(id == p.listCursors.size() && reply.at("tools").is_array(),"Invalid tools/list response.");
        auto& definitions = p.tool.definitions;
        for (const auto& tool : reply.at("tools")) definitions.push_back(tool);
        if (reply.contains("nextCursor")) {
            const auto cursor = text(reply,"nextCursor");
            require(p.listCursors.insert(cursor).second,"Repeated tools/list cursor.");
            p.send({{"jsonrpc","2.0"},{"id",p.listCursors.size()},{"method","tools/list"},{"params",{{"cursor",cursor}}}});
        } else {
            p.input.reset();
        }
        return;
    }
    require(p.task && id == p.task->id,"Unexpected MCP tool response.");
    auto& task = *p.task;
    const bool failed = reply.at("isError").get<bool>();
    const auto& body = reply.at("structuredContent");
    require(reply.at("content").is_array() && body.contains("result") && body.contains("error") &&
            body.at("error").is_null() != body.at("result").is_null(),"Invalid structured CLI response.");
    const auto& data = body.at("result");
    if (data.contains("next_cursor") && (!data.at("next_cursor").is_null() || task.options.contains("cursor"))) {
        p.cursor = data.at("next_cursor").is_null() ? string{} : text(data,"next_cursor");
        p.pageClient = p.cursor.empty() ? 0 : task.call->client;
    }
    task.lastOutput = body;
    ++task.outputs;
    task.metrics.sample(p.pid);
    publish({{"event",failed ? "error" : "output"},{"id",task.id},{"cli",task.cli},{"output",task.lastOutput}});
    string detail;
    if (failed && body.at("error").is_object()) detail = body.at("error").value("message","");
    finish(task,failed ? "failed" : "succeeded",failed ? 1 : 0,detail,reply);
    p.task.reset();
    p.idleSince = Clock::now();
}
}
