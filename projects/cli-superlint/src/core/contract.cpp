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
        validate(value, branches[value.contains("when-operation") ? 1 : 0], root, doc, path);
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
        for (auto &key : schema.value("required", Strings{}))
            require(value.contains(key), "Missing " + key);
        for (auto &[key, child] : value.items()) {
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
Strings exampleArguments(const Json &sample) {
    Strings args;
    if (!sample.contains("arguments"))
        return args;
    for (const auto &[name, value] : sample.at("arguments").items()) {
        args.push_back("--" + name);
        args.push_back(value.is_string() ? value.get<string>() : value.dump());
    }
    return args;
}

static vector<Strings> optionOrders(const Json &scope) {
    Strings names;
    for (const auto &field : scope.at("options"))
        if (field.contains("name"))
            names.push_back(field.at("name").get<string>());
    if (!scope.contains("forms"))
        return {names};
    vector<Strings> orders;
    Names used;
    for (const auto &form : scope.at("forms")) {
        auto order = form.at("required-options").get<Strings>();
        for (const auto &name : order) {
            if (find(names.begin(), names.end(), name) == names.end())
                throw Invalid("Unknown option in command form: " + name);
            used.insert(name);
        }
        orders.push_back(move(order));
    }
    for (const auto &name : names)
        if (!used.contains(name))
            throw Invalid("No command form requires --" + name);
    return orders;
}

const Json &projectSchema() {
    static const Json schema = parse(resources::projectSchema).data;
    return schema;
}
void validateProjectSchema(const Document &doc) {
    const auto &schema = projectSchema();
    validate(doc.data, schema, schema, doc, "");
}
void validateSchema(const Document &doc) {
    static const Json schema = parse(resources::schema).data;
    validate(resolve(doc.data), schema, schema, doc, "");
    const auto orders = optionOrders(doc.data);
    const auto &commands = doc.data.at("commands");
    Names reserved{"help", "describe"};
    if (commands.contains("mcp"))
        reserved.insert("mcp");
    Names shared, operations;
    for (const auto &entry : doc.data.at("options")) {
        if (entry.contains("name")) {
            const auto name = entry.at("name").get<string>();
            if (!operations.empty())
                throw Invalid("Declare shared options before when-operation groups.");
            if (!shared.insert(name).second || reserved.contains(name))
                throw Invalid("Duplicate or reserved option: --" + name);
            if (name == "operation" && entry.at("type") != "string")
                throw Invalid("--operation must be a string.");
            continue;
        }
        const auto operation = entry.at("when-operation").get<string>();
        if (!operations.insert(operation).second)
            throw Invalid("Duplicate operation: " + operation);
        auto names = shared;
        for (const auto &field : entry.at("options")) {
            const auto name = field.at("name").get<string>();
            if (!names.insert(name).second || reserved.contains(name) || name == "operation")
                throw Invalid("Duplicate or reserved option in " + operation + ": --" + name);
        }
        optionOrders(entry);
    }
    if (shared.contains("operation") != !operations.empty())
        throw Invalid("Declare a shared --operation selector and a when-operation group for each operation.");
    if (shared.contains("worker")) {
        const Strings launch{"worker", "idle-timeout-seconds"};
        for (const auto &order : orders)
            if (order != launch && ranges::find_first_of(order, launch) != order.end())
                throw Invalid("Worker mode requires a separate --worker --idle-timeout-seconds form.");
    }
    if (commands.contains("mcp")) {
        const auto run = commands.at("run").at("command").get<string>();
        auto words = splitCommand(commands.at("mcp").at("command").get<string>());
        if (words.size() < 2 || words.front() != run || words[1] != "--mcp")
            throw Invalid("Start commands.mcp.command with " + run + " --mcp.");
        words.erase(words.begin());
        validateExample(doc.data, words);
    }
    if (!doc.data.contains("examples"))
        return;
    for (const auto &sample : doc.data.at("examples")) {
        auto name = sample.at("command").get<string>();
        if (!commands.contains(name))
            throw Invalid("Unknown example command: " + name);
        if (name != "run")
            continue;
        auto args = exampleArguments(sample);
        if (args.empty() || args.front() == "--help" || args.front() == "--describe")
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
    if (!d.data.contains("options"))
        return;
    for (auto &[i, item] : d.data["options"].items()) {
        string path = "/options/" + i;
        if (item.contains("name"))
            inspect(item, path);
        else if (item.contains("options"))
            for (auto &[j, sub] : item["options"].items())
                inspect(sub, path + "/options/" + j);
    }
}
void validateExample(const Json &doc, const Strings &args) {
    if (args.size() == 1 && (args[0] == "--help" || args[0] == "--describe"))
        return;
    if (!args.empty() && args.front() == "--mcp") {
        if (!doc.at("commands").contains("mcp"))
            throw Invalid("This contract does not declare an MCP command.");
        map<string, const Json *> fields;
        for (const auto &field : doc.at("options"))
            if (field.contains("name"))
                fields.emplace(field.at("name").get<string>(), &field);
        Strings required;
        if (fields.contains("worker")) {
            if (!fields.contains("idle-timeout-seconds") || fields.at("idle-timeout-seconds")->at("type") != "integer")
                throw Invalid("MCP requires an integer --idle-timeout-seconds option.");
            required = {"idle-timeout-seconds"};
        } else if (fields.contains("config") && fields.contains("user-id")) {
            required = {"config", "user-id"};
        }
        if (args.size() != 1 + 2 * required.size())
            throw Invalid(required.empty() ? "Use --mcp alone." : "Supply all required MCP launch options.");
        for (size_t i = 0; i < required.size(); ++i) {
            const auto &value = args[2 * i + 2];
            if (args[2 * i + 1] != "--" + required[i] || value.empty() || value.starts_with("--"))
                throw Invalid("Expected --" + required[i] + " followed by its value.");
            decode(value, *fields.at(required[i]));
        }
        return;
    }
    if (args.empty() || args.size() % 2)
        throw Invalid("Expected a value for every option.");
    Json values = Json::object();
    Strings supplied;
    for (size_t i = 0; i < args.size(); i += 2) {
        if (!args[i].starts_with("--") || args[i].size() == 2 || args[i + 1].empty() ||
            args[i + 1].starts_with("--"))
            throw Invalid("Expected a named option followed by its value.");
        string name = args[i].substr(2);
        if (values.contains(name))
            throw Invalid("Duplicate option " + args[i]);
        supplied.push_back(name);
        values[name] = args[i + 1];
    }
    const string operation = values.value("operation", "");
    const bool dynamic = hasExpressions(doc);
    for (int pass = 0; pass < (dynamic ? 2 : 1); pass++) {
        Json resolved;
        if (dynamic)
            resolved = resolve(doc, pass ? values : Json::object());
        const Json &spec = dynamic ? resolved : doc;
        const Json *group = nullptr;
        map<string, const Json *> fields;
        for (const auto &entry : spec.at("options")) {
            if (entry.contains("name")) {
                fields.emplace(entry.at("name").get<string>(), &entry);
            } else if (entry.at("when-operation") == operation) {
                group = &entry;
                for (const auto &field : entry.at("options"))
                    fields.emplace(field.at("name").get<string>(), &field);
            }
        }
        if (!operation.empty() && !group)
            throw Invalid("Unknown operation: " + operation);
        const auto alternatives = group ? optionOrders(*group) : vector<Strings>{{}};
        bool matched = false;
        for (const auto &common : optionOrders(spec)) {
            if (common.size() > supplied.size() || !equal(common.begin(), common.end(), supplied.begin()))
                continue;
            const Strings rest(supplied.begin() + common.size(), supplied.end());
            if (find(alternatives.begin(), alternatives.end(), rest) != alternatives.end()) {
                matched = true;
                break;
            }
        }
        if (!matched)
            throw Invalid("Example options do not match the required order for this command.");
        for (size_t i = 0; i < supplied.size(); ++i)
            values[supplied[i]] = decode(args[i * 2 + 1], *fields.at(supplied[i]));
        if (group && group->contains("allowed-output-formats")) {
            const auto formats = group->at("allowed-output-formats").get<Strings>();
            string ext = Path(values.value("output", "")).extension();
            if (ext.starts_with('.'))
                ext.erase(0, 1);
            transform(ext.begin(), ext.end(), ext.begin(), ::tolower);
            if (find(formats.begin(), formats.end(), ext) == formats.end())
                throw Invalid("Invalid output format.");
        }
    }
}
}
