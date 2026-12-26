#include "supervisor.hpp"

namespace supervisor {
namespace {
bool identifier(const Json& id) {
    return id.is_string() || id.is_number_integer();
}

Json result(Json body) {
    bool failed = !body.at("error").is_null();
    auto text = body.dump(-1,' ',false,Json::error_handler_t::replace);
    return {{"content",Json::array({{{"type","text"},{"text",std::move(text)}}})},
            {"structuredContent",std::move(body)},{"isError",failed}};
}
}

void Client::reply(const Json& id, Json value) {
    push({{"jsonrpc","2.0"},{"id",id},{"result",std::move(value)}},false);
}

void Client::reject(const Json& id, int code, const string& message) {
    push({{"jsonrpc","2.0"},{"id",id},{"error",{{"code",code},{"message",message}}}},false);
}

void Supervisor::mcpControls() {
    auto add = [&](const string& op, const string& description) {
        Json properties = Json::object(), required = Json::array();
        if (op != "status") {
            properties["id"] = {{"type","string"},{"minLength",1},{"description","Task ID from supervisor_status."}};
            required.push_back("id");
        }
        if (op == "priority") {
            properties["priority"] = {{"type","string"},{"enum",{"high","medium","low"}}};
            required.push_back("priority");
        }
        string name = "supervisor_" + op;
        routes.emplace(name,nullptr);
        catalog.push_back({{"name",name},{"description",description},
            {"inputSchema",{{"type","object"},{"properties",properties},{"required",required},{"additionalProperties",false}}}});
    };
    add("status","Show available CLIs, workers, memory, queued and running tasks, and recent completions.");
    add("task","Inspect a Supervisor task and its latest output.");
    add("cancel","Cancel a queued or running Supervisor task.");
    add("priority","Change the priority of a queued Supervisor task.");
}

void Supervisor::registerTools(Tool& tool) {
    // Validate the entire list before publishing any part of this CLI.
    set<string> names;
    for (const auto& item : tool.definitions) {
        const auto name = text(item,"name");
        require(item.contains("inputSchema") && item.at("inputSchema").is_object(),"Missing MCP input schema.");
        require(!routes.contains(name) && names.insert(name).second,"Duplicate MCP tool: " + name);
    }
    require(!names.empty(),"The CLI did not advertise any MCP tools.");
    for (auto& item : tool.definitions) {
        routes.emplace(text(item,"name"),&tool);
        catalog.push_back(std::move(item));
    }
    tool.definitions.clear();
    tool.available = true;
}

void Supervisor::mcpRequest(Client& client, const string& line) {
    if (line.size() > 65536) return client.reject(nullptr,-32600,"MCP request exceeds 64 KiB.");
    Json request;
    try { request = parse(line); }
    catch (const exception&) { return client.reject(nullptr,-32700,"Invalid JSON request."); }
    if (!request.contains("jsonrpc") || request.at("jsonrpc") != "2.0" ||
        !request.contains("method") || !request.at("method").is_string())
        return client.reject(nullptr,-32600,"Invalid JSON-RPC request.");
    const auto& method = request.at("method");
    const auto params = request.value("params",Json::object());
    if (!request.contains("id")) {
        if (method == "notifications/initialized" && client.state == Client::State::initializing)
            client.state = Client::State::ready;
        if (method == "notifications/cancelled" && params.contains("requestId")) {
            const auto& id = params.at("requestId");
            erase(client.lists,id);
            auto found = client.calls.find(id);
            if (found == client.calls.end()) return;
            string task = found->second;
            client.calls.erase(found);
            command({{"operation","cancel"},{"id",task}});
        }
        return;
    }
    const auto& id = request.at("id");
    if (!identifier(id)) return client.reject(nullptr,-32600,"Invalid request ID.");
    if (!params.is_object()) return client.reject(id,-32602,"Expected an object for params.");
    if (client.calls.contains(id) || find(client.lists.begin(),client.lists.end(),id) != client.lists.end())
        return client.reject(id,-32600,"Request ID already in use.");
    if (method == "ping") return client.reply(id,Json::object());
    if (method == "initialize") {
        if (client.state != Client::State::start) return client.reject(id,-32600,"Already initialized.");
        if (!params.contains("protocolVersion") || !params.at("protocolVersion").is_string())
            return client.reject(id,-32602,"Missing protocol version.");
        auto version = params.at("protocolVersion");
        if (version != "2025-06-18" && version != "2025-03-26" && version != "2024-11-05")
            version = "2025-11-25";
        client.state = Client::State::initializing;
        return client.reply(id,{{"protocolVersion",version},{"capabilities",{{"tools",Json::object()}}},
                                {"serverInfo",{{"name","supervisor"},{"version","local"}}}});
    }
    if (client.state != Client::State::ready) return client.reject(id,-32002,"Initialize the server first.");
    if (method == "tools/list") {
        if (ready) return client.reply(id,{{"tools",catalog}});
        if (client.lists.size() >= 16) return client.reject(id,-32000,"Discovery is already pending.");
        client.lists.push_back(id);
        return;
    }
    if (method == "resources/list") return client.reply(id,{{"resources",Json::array()}});
    if (method == "resources/templates/list") return client.reply(id,{{"resourceTemplates",Json::array()}});
    if (method != "tools/call") return client.reject(id,-32601,"Method not found.");
    if (!params.contains("name") || !params.at("name").is_string()) return client.reject(id,-32602,"Expected a tool name.");
    const auto name = params.at("name").get<string>();
    auto route = routes.find(name);
    if (route == routes.end()) return client.reject(id,-32602,"Unknown tool.");
    auto options = params.value("arguments",Json::object());
    if (!options.is_object()) return client.reject(id,-32602,"Expected an arguments object.");
    Json token = nullptr;
    if (params.contains("_meta") && params.at("_meta").contains("progressToken")) {
        token = params.at("_meta").at("progressToken");
        if (!identifier(token)) return client.reject(id,-32602,"Invalid progress token.");
    }
    try {
        if (!route->second) {
            require(!options.contains("operation"),"Use the named Supervisor tool.");
            options["operation"] = name.substr(string_view("supervisor_").size());
            return client.reply(id,result(response(command(options))));
        }
        const string task = to_string(getpid()) + "-" + to_string(++nextTask);
        client.calls.emplace(id,task);
        submit({{"operation","submit"},{"id",task},{"cli",route->second->name},{"options",std::move(options)}},
               McpCall{client.number,id,std::move(token),name});
    } catch (const Failure& ex) {
        client.calls.erase(id);
        client.reply(id,result(error(ex.id,ex.what())));
    } catch (const exception& ex) {
        client.calls.erase(id);
        client.reply(id,result(error("request-failed",ex.what())));
    }
}

void Supervisor::mcpFinish(const Task& task, const string& state, const string& message, Json reply) {
    const auto& call = *task.call;
    auto* client = api.findClient(call.client);
    if (!client) return;
    auto pending = client->calls.find(call.request);
    if (pending == client->calls.end() || pending->second != task.id) return;
    client->calls.erase(pending);
    if (reply.is_null()) reply = result(error(state,message.empty() ? "Task " + state + "." : message));
    client->reply(call.request,std::move(reply));
}
}
