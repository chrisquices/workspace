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
            for (auto *item = node->data.mapping.pairs.start; item < node->data.mapping.pairs.top; ++item) {
                auto *k = yaml_document_get_node(&doc, item->key);
                if (!k || k->type != YAML_SCALAR_NODE)
                    throw Invalid("Expected a scalar mapping key.");
                string key((char *)k->data.scalar.value, k->data.scalar.length);
                if (value.contains(key))
                    throw Invalid("Duplicate YAML key: " + key);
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
        size_t marker = 0;
        size_t span = 0, index = 0;
        int line = 1;
        for (size_t i = 0; i < text.size(); i++) {
            if ((text[i] & 0xc0) == 0x80)
                continue;
            // libyaml positions count characters, while edits use byte offsets.
            while (marker < result.foldMarkers.size() && result.foldMarkers[marker] == index)
                result.foldMarkers[marker++] = i;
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
        validate(value, branches[value.contains("when-type") ? 1 : 0], root, doc, path);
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
Strings exampleArguments(const Json &doc, const Json &sample) {
    Strings args;
    if (sample.contains("subcommand"))
        args.push_back(sample.at("subcommand").get<string>());
    for (auto &word : sample.value("operands", Strings{}))
        args.push_back(word);
    if (!sample.contains("arguments"))
        return args;
    for (const auto &[name, value] : sample.at("arguments").items()) {
        args.push_back("--" + name);
        const auto &options = doc.at("options");
        auto field = find_if(options.begin(), options.end(), [&](const Json &option) {
            return option.value("name", "") == name;
        });
        if (field != options.end() && field->at("type") == "flag") {
            if (value != true)
                throw Invalid("Set --" + name + " to true or omit it.");
        } else
            args.push_back(value.is_string() ? value.get<string>() : value.dump());
    }
    return args;
}

static void validateForm(const Json &doc, const Strings &args) {
    map<string, const Json *> fields;
    Names commands, supplied;
    for (const auto &option : doc.at("options"))
        fields.emplace(option.at("name").get<string>(), &option);
    for (const auto &form : doc.at("forms"))
        if (form.contains("subcommand"))
            commands.insert(form.at("subcommand").get<string>());
    Strings operands;
    for (size_t i = 0; i < args.size(); ++i) {
        if (!args[i].starts_with("--")) {
            if (args[i].empty() || args[i].starts_with('-'))
                throw Invalid("Unexpected argument: " + args[i]);
            operands.push_back(args[i]);
            continue;
        }
        auto name = args[i].substr(2);
        if (!fields.contains(name) || !supplied.insert(name).second)
            throw Invalid("Unknown or repeated option " + args[i]);
        const auto &field = *fields.at(name);
        if (field.at("type") != "flag") {
            if (++i == args.size() || args[i].starts_with("--") || args[i].empty())
                throw Invalid("Missing value for --" + name);
            decode(args[i], field);
        }
    }
    string command;
    if (!operands.empty() && commands.contains(operands.front())) {
        command = operands.front();
        operands.erase(operands.begin());
    }
    for (const auto &form : doc.at("forms")) {
        if (form.value("subcommand", "") != command)
            continue;
        auto count = form.value("operands", Strings{}).size();
        if (operands.size() < count || (operands.size() > count && !form.value("variadic", false)))
            continue;
        auto required = form.value("required-options", Names{});
        auto allowed = form.value("options", Names{});
        allowed.insert(required.begin(), required.end());
        if (includes(supplied.begin(), supplied.end(), required.begin(), required.end()) &&
            includes(allowed.begin(), allowed.end(), supplied.begin(), supplied.end()))
            return;
    }
    throw Invalid("Example does not match a declared command form.");
}

void validateSchema(const Document &doc) {
    static const Json schema = parse(resources::schema).data;
    validate(resolve(doc.data), schema, schema, doc, "");
    if (doc.data.contains("forms")) {
        Names names;
        for (const auto &option : doc.data.at("options")) {
            if (!option.contains("name"))
                throw Invalid("Command forms cannot be combined with conditional option groups.");
            names.insert(option.at("name").get<string>());
        }
        for (const auto &form : doc.data.at("forms")) {
            if (form.value("variadic", false) && !form.contains("operands"))
                throw Invalid("Variadic forms must declare an operand.");
            for (auto key : {"options", "required-options"})
                for (auto &name : form.value(key, Strings{}))
                    if (!names.contains(name))
                        throw Invalid("Unknown option in command form: " + name);
        }
    }
    if (!doc.data.contains("examples"))
        return;
    for (const auto &sample : doc.data.at("examples")) {
        auto name = sample.at("command").get<string>();
        if (!doc.data.at("commands").contains(name))
            throw Invalid("Unknown example command: " + name);
        if (name != "run")
            continue;
        auto args = exampleArguments(doc.data, sample);
        if (args.empty() || args.front() == "--help" || args.front() == "--describe")
            throw Invalid("Supply a concrete run example.");
        if (sample.contains("subcommand") && (!doc.data.contains("forms") ||
            none_of(doc.data.at("forms").begin(), doc.data.at("forms").end(), [&](const Json &form) {
                return form.value("subcommand", "") == sample.at("subcommand").get<string>();
            })))
            throw Invalid("Undeclared example subcommand.");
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
    if (doc.contains("forms"))
        return validateForm(doc, args);
    if (args.size() % 2)
        throw Invalid("Expected a value for every option.");
    Json values = Json::object();
    for (size_t i = 0; i < args.size(); i += 2) {
        if (!args[i].starts_with("--") || args[i + 1].starts_with('-'))
            throw Invalid("Expected an option followed by its value.");
        string name = args[i].substr(2);
        if (values.contains(name))
            throw Invalid("Duplicate option " + args[i]);
        values[name] = args[i + 1];
    }
    bool dynamic = hasExpressions(doc);
    for (int pass = 0; pass < (dynamic ? 2 : 1); pass++) {
        Json resolved;
        if (dynamic)
            resolved = resolve(doc, pass ? values : Json::object());
        const Json &spec = dynamic ? resolved : doc;
        size_t index = 0;
        bool grouped = false, selected = false;
        auto check = [&](const Json &f) {
            string name = f.at("name");
            if (index >= args.size() || args[index] != "--" + name)
                throw Invalid("Expected --" + name + " at position " + to_string(index / 2 + 1) + ".");
            values[name] = decode(args[index + 1], f);
            index += 2;
        };
        for (auto &entry : spec.at("options")) {
            if (entry.contains("name")) {
                check(entry);
                continue;
            }
            grouped = true;
            if (entry.at("when-type") != values.value("type", ""))
                continue;
            selected = true;
            for (auto &field : entry.at("options"))
                check(field);
            auto formats = entry.value("allowed-output-formats", Strings{});
            if (!formats.empty()) {
                string ext = Path(values.value("output", "")).extension();
                if (ext.starts_with('.'))
                    ext.erase(0, 1);
                transform(ext.begin(), ext.end(), ext.begin(), ::tolower);
                if (find(formats.begin(), formats.end(), ext) == formats.end())
                    throw Invalid("Invalid output format.");
            }
        }
        if (grouped && !selected)
            throw Invalid("Unknown command type.");
        if (index != args.size())
            throw Invalid("Unexpected option " + args[index]);
    }
}
}
