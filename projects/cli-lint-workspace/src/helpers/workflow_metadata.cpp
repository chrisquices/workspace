#include "skill_directories.hpp"
#include <fstream>
#include <regex>
#include <yaml.h>

namespace workspace {
bool kebabCase(const std::string &text) {
    static const std::regex pattern("[a-z0-9]+(-[a-z0-9]+)*");
    return std::regex_match(text, pattern);
}

bool workflowConfig(const Path &path) {
    auto ext = path.extension();
    return ext == ".json" || ext == ".yaml" || ext == ".yml";
}

static std::string scalar(yaml_node_t *node) {
    if (!node || node->type != YAML_SCALAR_NODE)
        return {};
    return {reinterpret_cast<char *>(node->data.scalar.value), node->data.scalar.length};
}

static yaml_node_t *field(yaml_document_t &doc, yaml_node_t *node, const std::string &key) {
    if (node && node->type == YAML_MAPPING_NODE)
        for (auto p = node->data.mapping.pairs.start; p != node->data.mapping.pairs.top; ++p)
            if (scalar(yaml_document_get_node(&doc, p->key)) == key)
                return yaml_document_get_node(&doc, p->value);
    return nullptr;
}

static void readCommands(yaml_document_t &doc, Workflow &workflow) {
    auto commands = field(doc, yaml_document_get_root_node(&doc), "commands");
    if (!commands || commands->type != YAML_MAPPING_NODE)
        return;
    for (auto p = commands->data.mapping.pairs.start; p != commands->data.mapping.pairs.top; ++p) {
        auto &command = workflow.commands.emplace_back();
        command.name = scalar(yaml_document_get_node(&doc, p->key));
        auto argv = field(doc, yaml_document_get_node(&doc, p->value), "argv");
        if (!argv || argv->type != YAML_SEQUENCE_NODE)
            continue;
        auto args = argv->data.sequence.items;
        if (args.start == args.top)
            continue;
        auto first = scalar(yaml_document_get_node(&doc, args.start[0]));
        if (first.starts_with("workflows/"))
            command.script = first;
        else if (args.top - args.start >= 2)
            command.script = scalar(yaml_document_get_node(&doc, args.start[1]));
    }
}

static std::string readYaml(const Path &path, Workflow &workflow) {
    std::ifstream input(path);
    if (!input)
        return "Cannot read YAML.";
    std::string data(std::istreambuf_iterator<char>(input), {});
    yaml_parser_t parser;
    if (!yaml_parser_initialize(&parser))
        throw std::bad_alloc();
    yaml_parser_set_input_string(&parser, reinterpret_cast<const unsigned char *>(data.data()), data.size());
    std::string error;
    while (true) {
        yaml_document_t doc;
        if (!yaml_parser_load(&parser, &doc)) {
            error = parser.problem ? parser.problem : "Invalid YAML.";
            break;
        }
        bool end = !yaml_document_get_root_node(&doc);
        if (!end && path.filename() == "metadata.yaml")
            readCommands(doc, workflow);
        yaml_document_delete(&doc);
        if (end)
            break;
    }
    yaml_parser_delete(&parser);
    return error;
}

Workflow readWorkflow(const Path &folder, const Entries &entries) {
    Workflow workflow;
    for (const auto &[name, type] : entries) {
        if (type != fs::file_type::regular || !workflowConfig(name))
            continue;
        auto path = folder / name;
        auto error = name.extension() == ".json" ? readManifest(path).error : readYaml(path, workflow);
        if (!error.empty())
            workflow.errors.emplace(path, error);
    }
    return workflow;
}
}
