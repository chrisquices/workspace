#include "supervisor.hpp"
#include <yaml.h>
#include <fcntl.h>
#include <stdio.h>
#include <sys/stat.h>
#include <regex>

namespace supervisor {
void require(bool ok, const string& message) {
    if (!ok) throw Failure("invalid-request", message);
}

Json parse(const string& input) {
    vector<set<string>> keys;
    auto value = Json::parse(input, [&](int depth, Json::parse_event_t event, Json& part) {
        require(depth < 64, "JSON nesting is too deep.");
        if (event == Json::parse_event_t::object_start) keys.emplace_back();
        if (event == Json::parse_event_t::key)
            require(keys.back().insert(part.get<string>()).second, "Duplicate JSON key.");
        if (event == Json::parse_event_t::object_end) keys.pop_back();
        return true;
    }, false);
    require(value.is_object(), "Expected a JSON object.");
    return value;
}

string text(const Json& object, const string& key) {
    require(object.contains(key) && object.at(key).is_string(), "Expected a string for " + key + ".");
    auto value = object.at(key).get<string>();
    require(!value.empty() && value.find('\0') == string::npos, "Invalid " + key + ".");
    return value;
}

void fields(const Json& object, initializer_list<string_view> allowed) {
    require(object.is_object(), "Expected a mapping.");
    for (const auto& [key, value] : object.items())
        require(find(allowed.begin(), allowed.end(), key) != allowed.end(), "Unknown field: " + key);
}

string privateFile(const fs::path& path, bool secret) {
    Fd file(open(path.c_str(), O_RDONLY | O_CLOEXEC | O_NOFOLLOW | O_NONBLOCK));
    struct stat st{};
    require(file.value >= 0 && !fstat(file.value, &st) && S_ISREG(st.st_mode) && st.st_uid == geteuid() &&
            !(st.st_mode & (secret ? 0077 : 0022)), "Check ownership and permissions of " + path.string());
    require(st.st_size > 0 && st.st_size <= 1024 * 1024, "Invalid file size for " + path.string());
    string data(st.st_size, '\0');
    size_t offset = 0;
    while (offset < data.size()) {
        auto count = read(file.value, data.data() + offset, data.size() - offset);
        if (count < 0 && errno == EINTR) continue;
        require(count > 0, "Cannot read " + path.string());
        offset += count;
    }
    return data;
}

void privateDirectory(const fs::path& path) {
    require(fs::is_directory(path), "Directory does not exist: " + path.string());
    struct stat st{};
    require(!lstat(path.c_str(), &st) && S_ISDIR(st.st_mode) && st.st_uid == geteuid() && !(st.st_mode & 0077),
            "Use a private directory owned by this user (mode 700): " + path.string());
}

namespace {
struct Yaml {
    yaml_parser_t parser{};
    yaml_document_t document{};
    Yaml() { if (!yaml_parser_initialize(&parser)) throw bad_alloc(); }
    ~Yaml() { yaml_document_delete(&document); yaml_parser_delete(&parser); }

    Json readNode(yaml_node_t* node, int depth) {
        require(node && depth <= 3, "Invalid config nesting.");
        if (node->type == YAML_SCALAR_NODE) {
            string value(reinterpret_cast<char*>(node->data.scalar.value), node->data.scalar.length);
            if (node->data.scalar.style == YAML_PLAIN_SCALAR_STYLE) {
                if (value == "true" || value == "false") return value == "true";
                if (!value.empty() && value.find_first_not_of("0123456789") == value.npos) {
                    require(value.size() <= 10, "Number out of range in config.");
                    return stoll(value);
                }
            }
            return value;
        }
        require(node->type == YAML_MAPPING_NODE, "Use mappings and scalars in the config.");
        Json object = Json::object();
        for (auto* pair = node->data.mapping.pairs.start; pair < node->data.mapping.pairs.top; ++pair) {
            auto* key = yaml_document_get_node(&document, pair->key);
            require(key && key->type == YAML_SCALAR_NODE, "Expected a YAML field name.");
            string name(reinterpret_cast<char*>(key->data.scalar.value), key->data.scalar.length);
            require(!object.contains(name), "Duplicate configuration field: " + name);
            object[name] = readNode(yaml_document_get_node(&document, pair->value), depth + 1);
        }
        return object;
    }
};

string yaml(const Json& object, string indent = {}) {
    string result;
    for (const auto& [name, value] : object.items()) {
        result += indent + name + ":";
        if (value.is_object()) result += "\n" + yaml(value, indent + "  ");
        else result += " " + value.dump() + "\n";
    }
    return result;
}

int integer(const Json& data, const string& key, int minimum = 1) {
    require(data.contains(key) && data.at(key).is_number_integer() && data.at(key) >= minimum &&
            data.at(key) <= INT_MAX, "Invalid integer for " + key + ".");
    return data.at(key).get<int>();
}

bool boolean(const Json& data, const string& key) {
    require(data.contains(key) && data.at(key).is_boolean(), "Expected a boolean for " + key + ".");
    return data.at(key).get<bool>();
}

vector<vector<string>> forms(const Json& group) {
    vector<vector<string>> choices;
    if (group.contains("forms")) {
        for (const auto& form : group.at("forms"))
            choices.push_back(form.at("required-options").get<vector<string>>());
    } else {
        choices.emplace_back();
        for (const auto& field : group.at("options"))
            if (field.contains("name")) choices.back().push_back(text(field,"name"));
    }
    return choices;
}
}

Json readConfig(const fs::path& path) {
    const string data = privateFile(path, false);
    Yaml reader;
    yaml_parser_set_input_string(&reader.parser, reinterpret_cast<const unsigned char*>(data.data()), data.size());
    require(yaml_parser_load(&reader.parser, &reader.document), "Invalid YAML configuration.");
    auto value = reader.readNode(yaml_document_get_root_node(&reader.document), 0);
    yaml_document_t extra{};
    require(yaml_parser_load(&reader.parser, &extra), "Invalid YAML document.");
    bool more = yaml_document_get_root_node(&extra);
    yaml_document_delete(&extra);
    require(!more, "Provide one YAML document.");
    return value;
}

void saveConfig(const fs::path& path, const Json& config, bool createOnly) {
    auto body = yaml(config);
    require(body.size() <= 1024 * 1024, "Configuration exceeds 1 MiB.");
    auto name = path.string() + ".XXXXXX";
    Fd out(mkstemp(name.data()));
    require(out.value >= 0, "Cannot prepare new configuration.");
    try {
        writeAll(out.value, body);
        require(!fsync(out.value), "Cannot flush configuration.");
        if (renamex_np(name.c_str(), path.c_str(), createOnly ? RENAME_EXCL : 0)) {
            // Another first launch may already have published a complete file.
            if (!createOnly || errno != EEXIST) throw runtime_error("Cannot save configuration.");
            unlink(name.c_str());
        }
    } catch (...) {
        unlink(name.c_str());
        throw;
    }
}

fs::path configPath(const fs::path& input) {
    const auto directory = fs::absolute(input);
    if (fs::is_regular_file(fs::symlink_status(directory))) return directory;
    privateDirectory(directory);
    const auto path = directory / "supervisor.yaml";
    if (fs::exists(fs::symlink_status(path))) return path;

    const auto bin = fs::canonical(executable()).parent_path();
    const bool workspace = bin.filename() == "dist" && bin.parent_path().filename() == "cli-supervisor";
    Json tools = Json::object();
    for (const string name : {"bgone", "frametag", "greymatter", "hearsay", "lookalike",
                              "metamorph", "sneakpeek", "superlint", "supermotion"}) {
        const auto file = workspace ? bin.parent_path().parent_path() / ("cli-" + name) / "dist" / name : bin / name;
        const bool worker = name == "frametag" || name == "greymatter" || name == "lookalike" || name == "sneakpeek";
        tools[name] = {
            {"path", file.string()}, {"mode", worker ? "worker" : name == "hearsay" ? "session" : "job"},
            {"enabled", fs::is_regular_file(fs::symlink_status(file)) && access(file.c_str(), X_OK) == 0},
            {"workers", 1}, {"priority", "medium"}, {"exclusive", name == "bgone" || name == "supermotion"},
            {"notify", false}, {"timeout", 0}, {"idle_timeout", 0}
        };
        if (worker) tools[name]["worker_idle_timeout_seconds"] = 5;
    }
    saveConfig(path, {{"queue", true}, {"max_workers", 2}, {"log_directory", "."}, {"clis", tools}}, true);
    return path;
}

int priorityRank(const string& name) {
    if (name == "high") return 3;
    if (name == "medium") return 2;
    if (name == "low") return 1;
    throw Failure("invalid-priority", "Use high, medium or low.");
}

Config::Config(Json input, const fs::path& base) : data(std::move(input)) {
    fields(data, {"log_directory","queue","max_workers","clis","http_origin"});
    logs = base / text(data, "log_directory");
    queue = boolean(data,"queue");
    limit = integer(data,"max_workers");
    if (!queue) limit = 1;
    if (data.contains("http_origin")) {
        origin = text(data,"http_origin");
        require(regex_match(origin, regex(R"(https?://[A-Za-z0-9.-]+(:[0-9]{1,5})?)")),
                "http_origin must be a single HTTP or HTTPS origin without a path.");
    }
    require(data.contains("clis") && data["clis"].is_object() && !data["clis"].empty(), "Define at least one CLI.");
    for (const auto& [name, values] : data["clis"].items()) {
        require(regex_match(name, regex("[a-z][a-z0-9-]*")), "Invalid CLI name: " + name);
        fields(values, {"enabled","path","mode","workers","priority","notify","exclusive",
                        "timeout","idle_timeout","worker_idle_timeout_seconds"});
        auto& cli = tools[name];
        cli.name = name;
        cli.path = (base / text(values,"path")).lexically_normal().string();
        cli.mode = text(values,"mode");
        require(cli.mode == "job" || cli.mode == "worker" || cli.mode == "session",
                "Use job, worker or session for " + name + ".");
        cli.enabled = boolean(values,"enabled");
        cli.workers = integer(values,"workers");
        cli.priority = text(values,"priority");
        priorityRank(cli.priority);
        cli.exclusive = boolean(values,"exclusive");
        cli.notify = boolean(values,"notify");
        cli.timeout = integer(values,"timeout",0);
        cli.idle = integer(values,"idle_timeout",0);
        if (cli.mode == "worker") cli.workerIdleTimeout = integer(values,"worker_idle_timeout_seconds",0);
        else require(!values.contains("worker_idle_timeout_seconds"), "Only a worker accepts worker_idle_timeout_seconds.");
    }
}

void Tool::discover(const Json& contract, bool mcp, bool queue) {
    require(contract.at("metadata").at("id") == "urn:cli-" + name + ":contract",
            "The executable's contract does not match " + name + ".");
    bool worker = false;
    for (const auto& common : forms(contract)) {
        if (find(common.begin(), common.end(), "worker") != common.end()) {
            worker = common == vector<string>{"worker","idle-timeout-seconds"};
            continue;
        }
        if (find(common.begin(), common.end(), "operation") == common.end()) {
            orders.push_back(common);
            continue;
        }
        for (const auto& group : contract.at("options")) {
            if (!group.contains("when-operation")) continue;
            for (auto order : forms(group)) {
                order.insert(order.begin(), common.begin(), common.end());
                operations[text(group,"when-operation")].push_back(std::move(order));
            }
        }
    }
    require(!orders.empty() || !operations.empty(), "The CLI has no usable options.");
    require(mode != "worker" || worker, "The CLI does not declare a worker launch form.");
    if (!mcp) {
        available = true;
        return;
    }
    require(contract.at("commands").contains("mcp"), "The CLI does not declare an MCP server.");
    require(mode != "session", "Interactive sessions cannot serve MCP calls.");
    require(!fs::equivalent(path,executable()), "Supervisor cannot route to itself.");
    mcpLaunch = {"--mcp"};
    if (worker) {
        mcpLaunch.push_back("--idle-timeout-seconds");
        mcpLaunch.push_back(to_string(queue && mode == "worker" ? workerIdleTimeout : 0));
    }
}

vector<string> Tool::arguments(const Json& options) const {
    require(options.is_object() && !options.contains("stdin"), "Supply one task using named options.");
    auto choices = &orders;
    if (options.contains("operation")) {
        auto group = operations.find(text(options,"operation"));
        require(group != operations.end(), "Unsupported operation for " + name + ".");
        choices = &group->second;
    }
    for (const auto& order : *choices) {
        if (order.size() != options.size() || !all_of(order.begin(), order.end(),
                [&](const string& key) { return options.contains(key); })) continue;
        vector<string> args;
        for (const auto& key : order) {
            const auto& value = options.at(key);
            require(value.is_number() || value.is_string() || value.is_boolean(), "Invalid value for --" + key);
            auto token = value.is_string() ? text(options, key) : value.dump();
            require(!token.starts_with("--"), "Expected a value for --" + key);
            args.push_back("--" + key);
            args.push_back(std::move(token));
        }
        return args;
    }
    throw Failure("invalid-options","Options do not match a task form declared by " + name + ".");
}
}
