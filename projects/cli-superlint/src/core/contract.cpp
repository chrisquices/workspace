#include "project.hpp"
#include "resources.hpp"
#include <yaml.h>
#include <charconv>
#include <cmath>
namespace cli {
int Document::line(string key) const {
    auto it = position.find(key);
    while (it == position.end() && key.starts_with("/")) {
        key = key.substr(0, key.rfind('/'));
        it = position.find(key);
    }
    return it == position.end() ? 0 : it->second;
}
namespace {
struct Reader {
    yaml_parser_t parser{};
    yaml_document_t doc{};
    Document result;
    size_t visited = 0, expanded = 0;
    set<int> active;
    vector<pair<size_t, size_t>> spans;
    Reader() {
        if (!yaml_parser_initialize(&parser))
            throw bad_alloc();
    }
    ~Reader() {
        yaml_document_delete(&doc);
        yaml_parser_delete(&parser);
    }
    Json visit(int idx, const string &path) {
        if (active.size() > 128 || !active.insert(idx).second || ++visited > 200000)
            throw Invalid("Recursive or oversized YAML document.");
        auto *node = yaml_document_get_node(&doc, idx);
        if (!node)
            throw Invalid("Invalid YAML node.");
        result.position.try_emplace(path, node->start_mark.line + 1);
        Json value;
        if (node->type == YAML_MAPPING_NODE) {
            value = Json::object();
            Names normalized;
            for (auto *item = node->data.mapping.pairs.start; item < node->data.mapping.pairs.top; ++item) {
                auto *k = yaml_document_get_node(&doc, item->key);
                if (!k || k->type != YAML_SCALAR_NODE)
                    throw Invalid("Expected a scalar mapping key.");
                string key((char *)k->data.scalar.value, k->data.scalar.length);
                if (value.contains(key))
                    throw Invalid("Duplicate YAML key: " + key);
                const string pattern = R"(\A[a-z][a-z0-9]*(?:-[a-z0-9]+)*\z)";
                auto replacement = key;
                if (!contains(key, pattern)) {
                    replace(replacement.begin(), replacement.end(), '_', '-');
                    if (!contains(replacement, pattern)) replacement.clear();
                    const bool quoted = k->data.scalar.style == YAML_SINGLE_QUOTED_SCALAR_STYLE ||
                                        k->data.scalar.style == YAML_DOUBLE_QUOTED_SCALAR_STYLE;
                    result.invalidKeys.push_back({key, replacement, k->start_mark.index + quoted,
                                                  int(k->start_mark.line + 1)});
                }
                if (!replacement.empty() && !normalized.insert(replacement).second)
                    result.keyCollision = replacement;
                if (key == "$comment")
                    result.properties.push_back(k->start_mark.line + 1);
                auto location = path + "/" + key;
                result.keyLines[location] = k->start_mark.line + 1;
                value[key] = visit(item->value, location);
            }
        } else if (node->type == YAML_SEQUENCE_NODE) {
            value = Json::array();
            for (auto *item = node->data.sequence.items.start; item < node->data.sequence.items.top; ++item)
                value.push_back(visit(*item, path + "/" + to_string(value.size())));
        } else {
            auto &s = node->data.scalar;
            expanded += s.length;
            if (expanded > 64000000)
                throw Invalid("Expanded YAML exceeds size limit.");
            string text((char *)s.value, s.length);
            spans.emplace_back(node->start_mark.index, node->end_mark.index);
            if (s.style == YAML_FOLDED_SCALAR_STYLE) {
                result.folded.push_back(node->start_mark.line + 1);
                result.foldMarkers.push_back(node->start_mark.index);
            }
            string tag = (char *)node->tag;
            if (tag == "!jsonata") {
                if (trim(text).empty())
                    throw Invalid("Empty JSONata expression.");
                value = {{"!jsonata", text}};
            } else if (tag.starts_with("!"))
                throw Invalid("Unsupported YAML tag: " + tag);
            else if (s.style == YAML_PLAIN_SCALAR_STYLE) {
                if (text.empty() || text == "~" || text == "null" || text == "Null" || text == "NULL")
                    value = nullptr;
                else if (text == "true" || text == "True" || text == "TRUE")
                    value = true;
                else if (text == "false" || text == "False" || text == "FALSE")
                    value = false;
                else if (contains(text, R"(^-?(0|[1-9][0-9]*)(\.[0-9]+)?([eE][+-]?[0-9]+)?$)"))
                    value = Json::parse(text);
                else
                    value = text;
            } else
                value = text;
        }
        active.erase(idx);
        return value;
    }
    Document load(const string &text) {
        result.text = text;
        yaml_parser_set_input_string(&parser, (const unsigned char *)text.data(), text.size());
        if (!yaml_parser_load(&parser, &doc))
            throw Invalid("YAML line " + to_string(parser.problem_mark.line + 1) + ": " +
                          (parser.problem ? parser.problem : "Invalid document"));
        if (!yaml_document_get_root_node(&doc))
            throw Invalid("Empty YAML document.");
        result.data = visit(1, "");
        yaml_document_t next{};
        if (!yaml_parser_load(&parser, &next))
            throw Invalid("Malformed YAML document.");
        bool extra = yaml_document_get_root_node(&next);
        yaml_document_delete(&next);
        if (extra)
            throw Invalid("Expected a single YAML document.");
        sort(spans.begin(), spans.end());
        sort(result.foldMarkers.begin(), result.foldMarkers.end());
        sort(result.invalidKeys.begin(), result.invalidKeys.end(),
             [](auto &a, auto &b) { return a.offset < b.offset; });
        size_t marker = 0, key = 0;
        size_t span = 0, index = 0;
        int line = 1;
        for (size_t i = 0; i < text.size(); i++) {
            if ((text[i] & 0xc0) == 0x80)
                continue;
            // libyaml positions count characters, while edits use byte offsets.
            while (marker < result.foldMarkers.size() && result.foldMarkers[marker] == index)
                result.foldMarkers[marker++] = i;
            while (key < result.invalidKeys.size() && result.invalidKeys[key].offset == index)
                result.invalidKeys[key++].offset = i;
            if (text[i] == '\n')
                line++;
            if (text[i] == '#' && (!i || isspace((unsigned char)text[i - 1]))) {
                while (span < spans.size() && spans[span].second <= index)
                    ++span;
                if ((span == spans.size() || spans[span].first > index) &&
                    (result.comments.empty() || result.comments.back() != line))
                    result.comments.push_back(line);
            }
            ++index;
        }
        return std::move(result);
    }
};
bool expression(const Json &j) { return j.is_object() && j.size() == 1 && j.contains("!jsonata"); }
void validate(const Json &value, const Json &schema, const Json &root, const Document &doc, string path) {
    auto require = [&](bool ok, string what) {
        if (!ok)
            throw Invalid("contract.yaml" + path + " (line " + to_string(doc.line(path)) + "): " + what);
    };
    if (schema.contains("$ref")) {
        auto ref = schema.at("$ref").get<string>();
        validate(value, root.at(Json::json_pointer(ref.substr(1))), root, doc, path);
        return;
    }
    if (schema.contains("oneOf")) {
        auto &branches = schema["oneOf"];
        validate(value, branches[value.contains("when-operation") ? 1 : value.contains("options") ? 2 : 0], root, doc, path);
        return;
    }
    if (schema.contains("type") && schema["type"].is_array()) {
        const auto &types = schema["type"];
        const string actual = value.is_number() ? "number" : value.type_name();
        require(find(types.begin(), types.end(), actual) != types.end(), "Unexpected " + actual);
    } else if (schema.contains("type")) {
        string type = schema["type"];
        require((type == "array" && value.is_array()) || (type == "object" && value.is_object()) ||
                    (type == "string" && value.is_string()) ||
                    (type == "boolean" && value.is_boolean()) ||
                    (type == "integer" && value.is_number_integer()) ||
                    (type == "number" && (value.is_number() || expression(value))),
                "Expected " + type);
    }
    if (schema.contains("enum"))
        require(find(schema["enum"].begin(), schema["enum"].end(), value) != schema["enum"].end(),
                "Unsupported value");
    if (schema.contains("pattern"))
        require(value.is_string() && contains(value, schema["pattern"]), "Invalid format");
    if (value.is_array()) {
        require(value.size() >= schema.value("minItems", 0u), "Missing items");
        set<string> seen;
        for (size_t i = 0; i < value.size(); ++i) {
            if (schema.value("uniqueItems", false))
                require(seen.insert(value[i].dump()).second, "Duplicate value");
            if (schema.contains("items"))
                validate(value[i], schema["items"], root, doc, path + "/" + to_string(i));
        }
    }
    if (value.is_object()) {
        require(value.size() >= schema.value("minProperties", 0u), "Missing properties");
        require(value.size() <= schema.value("maxProperties", UINT_MAX), "Too many properties");
        for (auto &key : schema.value("required", Strings{}))
            require(value.contains(key), "Missing " + key);
        for (auto &[key, child] : value.items()) {
            if (schema.contains("patternProperties")) {
                bool matched = false;
                for (const auto &[pattern, rule] : schema["patternProperties"].items()) {
                    if (!contains(key, pattern)) continue;
                    validate(child, rule, root, doc, path + "/" + key);
                    matched = true;
                }
                if (matched) continue;
            }
            if (schema.contains("propertyNames"))
                validate(key, schema["propertyNames"], root, doc, path);
            if (schema.contains("properties") && schema["properties"].contains(key))
                validate(child, schema["properties"][key], root, doc, path + "/" + key);
            else if (schema.contains("additionalProperties")) {
                auto &additional = schema["additionalProperties"];
                if (additional.is_boolean())
                    require(additional.get<bool>(), "Unexpected property " + key);
                else
                    validate(child, additional, root, doc, path + "/" + key);
            }
            if (schema.contains("dependentSchemas") && schema["dependentSchemas"].contains(key))
                validate(value, schema["dependentSchemas"][key], root, doc, path);
        }
    }
}
Json decode(const string &text, const Json &field) {
    for (auto &literal : field.value("allowed-literals", Strings{}))
        if (literal == text)
            return text;
    string type = field.at("type");
    Json value = text;
    if (type == "integer" || type == "number") {
        if (!contains(text, type == "integer" ? R"(^(0|[1-9][0-9]*)$)" : R"(^(0|[1-9][0-9]*)(\.[0-9]+)?$)"))
            throw Invalid("Expected " + type);
        value = Json::parse(text);
        if (value.get<double>() > 9007199254740991.)
            throw Invalid("Number exceeds exact range.");
    } else if (type == "boolean") {
        if (text != "true" && text != "false")
            throw Invalid("Expected true or false.");
        value = text == "true";
    } else if (type == "file-path" && (text.empty() || text.ends_with('/') || Path(text).filename() == "." ||
                                       Path(text).filename() == ".." || text.find("://") != string::npos))
        throw Invalid("Invalid path.");
    else if (type == "hex-color" && !contains(text, "^#[0-9A-Fa-f]{6}([0-9A-Fa-f]{2})?$"))
        throw Invalid("Invalid color.");
    if (field.contains("allowed-values") && field["allowed-values"].is_array() &&
        find(field["allowed-values"].begin(), field["allowed-values"].end(), value) ==
            field["allowed-values"].end())
        throw Invalid("Value is not allowed.");
    if (value.is_number()) {
        if (field.contains("minimum") && field["minimum"].is_number() && value < field["minimum"])
            throw Invalid("Value below minimum.");
        if (field.contains("maximum") && field["maximum"].is_number() && value > field["maximum"])
            throw Invalid("Value above maximum.");
    }
    return value;
}
}
Document parse(const string &text) {
    bool bom = text.starts_with("\xef\xbb\xbf");
    auto document = Reader().load(bom ? text.substr(3) : text);
    document.bom = bom;
    return document;
}
Strings exampleArguments(const Json &doc, const Json &sample) {
    Strings args;
    const auto name = sample.at("command").get<string>();
    if (name != "run") {
        args = splitCommand(doc.at("commands").at(name).at("command").get<string>());
        if (!args.empty()) args.erase(args.begin());
    }
    if (!sample.contains("arguments"))
        return args;
    for (const auto &[name, value] : sample.at("arguments").items()) {
        args.push_back("--" + name);
        args.push_back(value.is_string() ? value.get<string>() : value.dump());
    }
    return args;
}

const Json &projectSchema() {
    static const Json schema = parse(resources::projectSchema).data;
    return schema;
}
void validateProjectSchema(const Document &doc) {
    const auto &schema = projectSchema();
    validate(doc.data, schema, schema, doc, "");
}
// A name may recur in mutually exclusive branches of one selector only.
using Fields = map<string, const Json *>;
static Names validateEntries(const Json &entries, Fields shared, const Names &reserved) {
    map<string, string> owners;
    set<pair<string, string>> conditions;
    for (const auto &entry : entries) {
        if (entry.contains("name")) {
            auto name = entry.at("name").get<string>();
            if (!conditions.empty())
                throw Invalid("Declare required options before conditional groups.");
            if (reserved.contains(name) || !shared.emplace(name, &entry).second)
                throw Invalid("Duplicate or reserved option: --" + name);
            owners.emplace(name, "");
            continue;
        }
        for (const auto &[key, value] : entry.items()) {
            if (!key.starts_with("when-")) continue;
            const auto selector = key.substr(5);
            if (!shared.contains(selector) || !conditions.emplace(selector, value.dump()).second)
                throw Invalid("Missing selector or duplicate condition: " + key);
            const auto &field = *shared.at(selector);
            bool valid = field.at("type") == "boolean" && value.is_boolean();
            if (field.at("type") == "string" && value.is_string()) {
                valid = selector == "operation" ||
                        (field.contains("allowed-values") && ranges::find(field.at("allowed-values"), value) != field.at("allowed-values").end());
            }
            if (!valid) throw Invalid("Invalid value or selector for " + key);
            for (const auto &name : validateEntries(entry.at("options"), shared, reserved)) {
                if (!owners.emplace(name, selector).second && owners.at(name) != selector)
                    throw Invalid("Overlapping conditions for --" + name);
            }
        }
    }
    Names names;
    for (const auto &[name, owner] : owners) names.insert(name);
    return names;
}

void visitOptions(const Json &doc, const function<void(const Json &, const string &)> &visit) {
    auto walk = [&](auto &self, const Json &fields, const string &prefix) -> void {
        for (const auto &[i, field] : fields.items()) {
            auto path = prefix + "/" + i;
            if (field.contains("name")) visit(field, path);
            else if (field.contains("options")) self(self, field.at("options"), path + "/options");
        }
    };
    if (doc.contains("options")) walk(walk, doc.at("options"), "/options");
    if (doc.contains("commands"))
        for (const auto &[name, command] : doc.at("commands").items())
            if (command.contains("options")) walk(walk, command.at("options"), "/commands/" + name + "/options");
}

void validateSchema(const Document &doc) {
    static const Json schema = parse(resources::schema).data;
    validate(resolve(doc.data), schema, schema, doc, "");
    const auto &commands = doc.data.at("commands");
    const auto run = commands.at("run").at("command").get<string>();
    Names reserved{"help", "describe", "mcp"};
    for (const auto &[name, command] : commands.items()) {
        if (name == "build" || name == "run" || name == "help" || name == "describe") {
            if (command.contains("options")) throw Invalid("Unexpected options for " + name);
            continue;
        }
        auto words = splitCommand(command.at("command").get<string>());
        if (words.size() < 2 || words.front() != run || words[1] != "--" + name)
            throw Invalid("Start commands." + name + ".command with " + run + " --" + name + ".");
        if (command.contains("options")) validateEntries(command.at("options"), {}, {"help", "describe", "mcp"});
        if (name != "mcp") {
            reserved.insert(name);
            if (!command.contains("options")) throw Invalid("Missing launch options for " + name);
            const auto &first = command.at("options").front();
            if (first.at("name") != name || first.at("type") != "boolean" ||
                !first.contains("allowed-values") || first.at("allowed-values") != Json::array({true}))
                throw Invalid("Start " + name + " with its own boolean flag set to true.");
        }
        words.erase(words.begin());
        validateExample(doc.data, words);
    }
    if (commands.contains("worker")) {
        const auto &launch = commands.at("worker").at("options");
        if (launch.size() != 2 || launch[1].at("name") != "idle-timeout-seconds" || launch[1].at("type") != "integer")
            throw Invalid("Workers require --worker true and --idle-timeout-seconds.");
        if (commands.contains("mcp") && (!commands.at("mcp").contains("options") ||
            commands.at("mcp").at("options") != Json::array({launch[1]})))
            throw Invalid("Worker and MCP idle timeout declarations must agree.");
    }
    const auto &entries = doc.data.at("options");
    const auto names = validateEntries(entries, {}, reserved);
    const bool operations = ranges::any_of(entries, [](const Json &entry) { return entry.contains("when-operation"); });
    if (names.contains("operation") != operations)
        throw Invalid("Declare --operation with its when-operation groups.");
    if (!doc.data.contains("examples")) return;
    for (const auto &sample : doc.data.at("examples")) {
        auto name = sample.at("command").get<string>();
        if (!commands.contains(name)) throw Invalid("Unknown example command: " + name);
        if (name != "run") {
            if (sample.contains("arguments")) throw Invalid("Extra arguments for command: " + name);
            continue;
        }
        auto args = exampleArguments(doc.data, sample);
        if (args.empty() || commands.contains(args.front().substr(2)))
            throw Invalid("Supply a concrete run example.");
        validateExample(doc.data, args);
    }
}

void Project::optionKeys(const Names &keys) {
    auto &d = doc();
    auto inspect = [&](const Json &item, string path) {
        if (!item.is_object())
            return;
        for (auto &key : keys)
            if (item.contains(key))
                fail("Remove '" + key + "' from " +
                         (item.contains("name") && item["name"].is_string() ? item["name"].get<string>()
                                                                            : "option") +
                         ".",
                     "contract.yaml", d.line(path + "/" + key));
    };
    visitOptions(d.data, inspect);
}
void validateExample(const Json &doc, const Strings &args) {
    if (args.size() == 1 && (args[0] == "--help" || args[0] == "--describe")) return;
    if (args.empty() || !args.front().starts_with("--"))
        throw Invalid("Expected a named option.");
    const auto first = args.front().substr(2);
    const auto &commands = doc.at("commands");
    const bool mcp = first == "mcp";
    const bool launch = commands.contains(first) && (mcp || commands.at(first).contains("options"));
    if (mcp && !launch) throw Invalid("This contract does not declare an MCP command.");
    if (launch && !commands.at(first).contains("options")) {
        if (args.size() != 1) throw Invalid("Use --mcp alone.");
        return;
    }
    const bool dynamic = !launch && hasExpressions(doc);
    Json values = Json::object();
    for (int pass = 0; pass < (dynamic ? 2 : 1); ++pass) {
        Json resolved;
        if (dynamic) resolved = resolve(doc, values);
        const Json &spec = dynamic ? resolved : doc;
        values.clear();
        size_t i = mcp ? 1 : 0;
        const Json *operation = nullptr;
        auto read = [&](auto &self, const Json &entries) -> void {
            for (const auto &entry : entries) {
                if (entry.contains("name")) {
                    const auto name = entry.at("name").get<string>();
                    if (i + 1 >= args.size() || args[i] != "--" + name || args[i+1].empty() ||
                        args[i+1].starts_with("--") || values.contains(name))
                        throw Invalid("Expected --" + name + " followed by its value in contract order.");
                    values[name] = decode(args[i+1], entry);
                    i += 2;
                    continue;
                }
                for (const auto &[key, value] : entry.items()) {
                    if (!key.starts_with("when-")) continue;
                    const auto selector = key.substr(5);
                    if (values.contains(selector) && values.at(selector) == value) {
                        if (selector == "operation") operation = &entry;
                        self(self, entry.at("options"));
                    }
                }
            }
        };
        read(read, (launch ? commands.at(first) : spec).at("options"));
        if (values.contains("operation") && !operation) throw Invalid("Unknown operation.");
        if (i < args.size()) throw Invalid("Unexpected or inactive option: " + args[i]);
        if (operation && operation->contains("allowed-output-formats")) {
            const auto formats = operation->at("allowed-output-formats").get<Strings>();
            string ext = Path(values.value("output", "")).extension();
            if (ext.starts_with('.')) ext.erase(0, 1);
            transform(ext.begin(), ext.end(), ext.begin(), ::tolower);
            if (find(formats.begin(), formats.end(), ext) == formats.end()) throw Invalid("Invalid output format.");
        }
    }
}
}
