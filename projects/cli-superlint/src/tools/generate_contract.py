# This file must be byte-for-byte identical to every other CLI's src/tools/generate_contract.py.
# If any copies differ, notify the user immediately.
"""Generate the native CLI interface from contract.yaml during compilation."""

import json
from pathlib import Path
import re
import shlex
import sys

import yaml

TOOLS = Path(__file__).resolve().parent
PROJECT = TOOLS.parents[1]
GRAMMAR = {'prefix': '--',
 'value': '^(?!-)[^\\u0000]*$',
 'integer': '^(0|[1-9][0-9]*)$',
 'number': '^(0|[1-9][0-9]*)(\\.[0-9]+)?$',
 'boolean': {'true': True, 'false': False},
 'max-safe-integer': 9007199254740991,
 'switches': {'help': 'Show the available options.',
              'describe': 'Export the machine-readable contract.'},
 'exit-codes': {'success': 0,
                'failure': {'internal-error': 1,
                            'unknown-option': 2,
                            'invalid-options': 2,
                            'unreadable-input': 3,
                            'unsupported-input': 3,
                            'invalid-range': 3,
                            'output-conflict': 4,
                            'output-failed': 4,
                            'helper-unavailable': 5,
                            'preview-failed': 5,
                            'cancelled': 130}},
 'unknown-option': {'message': "Unknown option '{option}'. Run --help for usage."},
 'invalid-option-order': {'message': 'Invalid option order at position {position}. Expected '
                                     '{expected}, received {received}. {order}'}}
EXIT_CODES = GRAMMAR["exit-codes"]
ERRORS = EXIT_CODES["failure"]


class Loader(yaml.SafeLoader):
    pass


Loader.add_constructor("!jsonata", lambda loader, node: {"!jsonata": loader.construct_scalar(node)})


class Contract:
    def __init__(self):
        self.document = yaml.load((PROJECT / "contract.yaml").read_text(), Loader=Loader)
        self.common = {}
        self.groups = {}
        self.branches = {}
        for entry in self.document["options"]:
            if "name" in entry:
                if self.groups:
                    raise ValueError("Declare shared options before when-type groups.")
                self.add(self.common, entry)
                continue
            name = entry["when-type"]
            if not re.fullmatch("[a-z][a-z0-9-]*", name) or name in self.groups:
                raise ValueError(f"Invalid or duplicate operation: {name}")
            self.groups[name] = entry
            fields = self.common.copy()
            for option in entry["options"]:
                self.add(fields, option)
            self.branches[name] = fields

        if "forms" in self.document:
            if self.groups:
                raise ValueError("Command forms and when-type groups cannot be combined.")
            used = set()
            for form in self.document["forms"]:
                if "options" in form:
                    raise ValueError("Each form must declare only required-options.")
                names = form.get("required-options", [])
                if len(names) != len(set(names)) or not set(names).issubset(self.common):
                    raise ValueError("Unknown or repeated option in command form.")
                used.update(names)
            if used != set(self.common):
                raise ValueError("Every option must be required by a command form.")

    @staticmethod
    def add(fields, option):
        name = option["name"]
        if not re.fullmatch("[a-z][a-z0-9-]*", name) or name in fields or name in GRAMMAR["switches"]:
            raise ValueError(f"Invalid or duplicate option: {name}")
        if option["type"] not in TYPES or any(k in option for k in ("default", "default-value", "optional", "required")):
            raise ValueError(f"Expected a typed option with an explicit value: {name}")
        fields[name] = option


def format_example(data, sample):
    command = data["commands"][sample["command"]]["command"]
    words = shlex.split(command)
    if "subcommand" in sample:
        words.append(sample["subcommand"])
    words.extend(sample.get("operands", []))
    lines = [shlex.join(words)]
    for name, value in sample.get("arguments", {}).items():
        if not re.fullmatch("[a-z][a-z0-9-]*", name) or not isinstance(value, (str, bool, int, float)):
            raise ValueError(f"Invalid argument in {sample['title']}: {name}")
        text = str(value).lower() if isinstance(value, bool) else str(value)
        lines.append(f"    --{name} {shlex.quote(text)}")
    return " \\\n".join(lines)


def discovery(contract, switch):
    if switch == "describe":
        return json.dumps(contract.document, ensure_ascii=False, indent=2) + "\n"
    meta = contract.document["metadata"]
    commands = contract.document["commands"]
    usage = [commands["run"]["command"]]
    usage.extend(f"--{name} <{field['type']}>" for name, field in contract.common.items())
    if contract.groups:
        usage.append("...")
    lines = [meta["title"], meta["description"], "", "Usage"]
    if "forms" in contract.document:
        lines.extend(["  " + usage[0] + " [arguments]", "  Available options: " + " ".join(usage[1:])])
        for form in contract.document["forms"]:
            parts = [usage[0]]
            if "subcommand" in form:
                parts.append(form["subcommand"])
            parts.extend(form.get("operands", []))
            if form.get("variadic"):
                parts.append("...")
            for name in form.get("required-options", []):
                parts.append(f"--{name} <{contract.common[name]['type']}>")
            lines.append("  " + " ".join(parts))
    else:
        lines.append("  " + " ".join(usage))
    lines.extend(["", "Options"])
    for flag in GRAMMAR["switches"]:
        lines.append(f"  --{flag}  {commands[flag]['description']}")

    def show(option, indent):
        lines.append(f"{indent}--{option['name']} <{option['type']}>  {option['description']}")

    for field in contract.common.values():
        show(field, "  ")
    for name, group in contract.groups.items():
        lines.append(f'  When --type "{name}"')
        for field in group["options"]:
            show(field, "    ")
    lines.extend(["", "Examples"])
    for sample in contract.document.get("examples", []):
        if sample["command"] == "run":
            lines.extend(["", format_example(contract.document, sample)])
    return "\n".join(lines) + "\n"


TYPES = {"directory-path": "std::string_view", "file-path": "std::string_view", "hex-color": "std::string_view", "string": "std::string_view", "boolean": "bool", "number": "double", "integer": "std::int64_t"}


def identifier(name):
    if not re.fullmatch("[a-z][a-z0-9]*(-[a-z0-9]+)*", name):
        raise ValueError(f"Invalid contract identifier: {name}")
    return name.replace("-", "_")


def response_header():
    ids = {name: "".join(part.capitalize() for part in name.split("-")) for name in ERRORS}
    if len(set(ids.values())) != len(ids):
        raise ValueError("Error IDs must have distinct C++ names.")
    from importlib.metadata import distribution
    license_text = distribution("nlohmann_json").read_text("licenses/LICENSE")
    yield "#pragma once"
    yield "#include <nlohmann/json.hpp>"
    yield RESPONSE
    yield "namespace cli_contract {"
    yield f"[[gnu::used]] inline constexpr char json_license[] = {json.dumps(license_text)};"
    yield "enum class ErrorId { " + ", ".join(ids.values()) + " };"
    yield f'inline int Response::success_code() {{ return {EXIT_CODES["success"]}; }}'
    yield "inline Response::Error Response::lookup(ErrorId id) {"
    yield "    switch (id) {"
    for name, member in ids.items():
        yield f'        case ErrorId::{member}: return {{"{name}", {ERRORS[name]}}};'
    yield """    }
    throw std::invalid_argument("Unregistered error ID.");
}
}"""


def json_literal(value):
    encoded = json.dumps(value, ensure_ascii=False, allow_nan=False, separators=(",", ":"))
    return json.dumps(encoded, ensure_ascii=False)


def parser_header(contract, flags):
    grammar = {key: GRAMMAR[key] for key in ("prefix", "value", "integer", "number", "boolean",
                                             "max-safe-integer", "unknown-option", "invalid-option-order")}
    grammar["orders"] = {key: "Required order: " + " ".join("--" + name for name in fields)
                         for key, fields in {"": contract.common, **contract.branches}.items()}
    grammar["flags"] = [GRAMMAR["prefix"] + name for name in flags]
    grammar["switches"] = [GRAMMAR["prefix"] + name for name in GRAMMAR["switches"]]
    grammar["patterns"] = {"file-path": r"^(?![a-zA-Z][a-zA-Z0-9+.-]*://)(?!-$)(?:[^/\u0000]*/)*(?!\.{1,2}$)[^/\u0000]+$",
                           "hex-color": "^#[0-9A-Fa-f]{6}([0-9A-Fa-f]{2})?$"}
    yield "namespace cli_contract::detail {"
    yield f"inline constexpr char grammar_json[] = {json_literal(grammar)};"
    yield f"inline constexpr char contract_json[] = {json_literal(contract.document)};"
    yield "}"
    yield ARGUMENTS
    if not contract.groups:
        return

    yield "namespace cli_contract::detail {"
    from dependencies import jsonata
    source, notice = jsonata()
    license_text = "JSONata, Copyright IBM Corp. 2016, 2017, 2018. All rights reserved.\n" + notice
    yield f"[[gnu::used]] inline constexpr char jsonata_license[] = {json.dumps(license_text)};"
    yield "inline std::string resolver_source() {"
    yield "    std::string source;"
    source += "\n;" + (TOOLS / "resolve-bounds.js").read_text()
    # Keep each UTF-8 literal below the C++17 string literal size limit.
    yield f"    source.reserve({len(source.encode('utf-8'))});"
    for index in range(0, len(source), 16000):
        yield f"    source += {json.dumps(source[index:index + 16000], ensure_ascii=False)};"
    yield "    return source;\n}\n}"
    yield RESOLVER


def argument_type(key, field):
    if "allowed-literals" in field:
        native = TYPES[field["type"]]
        return f"arg_{identifier(key)}<std::variant<{native}, std::string_view>>"
    return f'arg_{identifier(key)}<{TYPES[field["type"]]}>'


def argument_value(key, field):
    value = f'args.values.at("{key}")'
    if "allowed-literals" in field:
        native = TYPES[field["type"]]
        return f"detail::value_or_literal<{native}>({value})"
    if TYPES[field["type"]] == "std::string_view":
        return f"{value}.get_ref<const std::string&>()"
    return f'{value}.get<{TYPES[field["type"]]}>()'


def dispatch(contract, commands):
    yield "        detail::Arguments args(argc, argv);"
    for name, fields in commands.items():
        if contract.groups:
            yield f'        if (args.values.at("type") == "{name}") {{'
        else:
            yield "        {"
        if any(isinstance(v, dict) and "!jsonata" in v for field in fields.values() for v in field.values()):
            yield "            args.resolve_bounds();"
        yield "            args.validate();"
        yield f"            return run_{identifier(name)}("
        args = [f"{argument_type(key, field)}{{{argument_value(key, field)}}}" for key, field in fields.items()]
        yield "                " + ",\n                ".join(args) + ");"
        yield "        }"
    if contract.groups:
        yield f'        throw detail::OptionError("Invalid value for {GRAMMAR["prefix"]}type.");'


def header(contract):
    if contract.groups:
        yield from response_header()
    else:
        yield "#pragma once"
        yield "#include <nlohmann/json.hpp>"
        yield "#include <cstdio>"
        yield "#include <cmath>"
        yield "namespace cli_contract { enum class ErrorId { UnknownOption, InvalidOptions }; }"
    commands = contract.branches
    flags = sorted(set(contract.common).union(*commands.values()))
    yield from parser_header(contract, flags)
    yield "namespace cli_contract {"
    for switch in GRAMMAR["switches"]:
        value = discovery(contract, switch)
        yield f"inline constexpr std::string_view {identifier(switch)} ="
        for line in value.splitlines(keepends=True):
            yield "    " + json.dumps(line, ensure_ascii=False)
        yield ";"

    if not commands:
        yield "struct Input {"
        yield "    const detail::Json& values;"
        yield "    const std::vector<std::string>& operands;"
        yield "    const std::string& subcommand;"
        for key, field in contract.common.items():
            method = identifier(key)
            kind = TYPES[field["type"]].replace("std::string_view", "std::string")
            yield f'    {kind} {method}() const {{ return values.at("{key}").get<{kind}>(); }}'
            if "forms" in contract.document:
                yield f'    bool has_{method}() const {{ return values.contains("{key}"); }}'
        yield "};"
        yield ENTRY
        return

    # A name change must break the signature even when both values have the same scalar type.
    for flag in flags:
        yield f"template<class T> struct arg_{identifier(flag)} {{ T value; }};"

    for branch, group in contract.groups.items():
        if "constants" in group:
            yield f"struct constants_{identifier(branch)} {{"
            for key, value in group["constants"].items():
                if type(value) is not int or abs(value) > GRAMMAR["max-safe-integer"]:
                    raise ValueError(f"Expected a safe integer for {branch}.{key}")
                yield f"    static constexpr std::int64_t {identifier(key)} = {value};"
            yield "};"

    yield "\nstruct Commands {\n    virtual ~Commands() = default;"
    for name, fields in commands.items():
        arguments = [argument_type(key, field) for key, field in fields.items()]
        yield f"    virtual Response run_{identifier(name)}(\n        " + ",\n        ".join(arguments) + ") = 0;"

    yield """
    int run(int argc, const char* const* argv) {
        if (started.test_and_set()) return Response::lookup(ErrorId::InternalError).code;
        const int write_error = Response::lookup(ErrorId::OutputFailed).code;
        if (argc == 2) {
            const std::string_view flag(argv[1]);"""
    for switch in GRAMMAR["switches"]:
        flag = json.dumps(GRAMMAR["prefix"] + switch)
        yield f"            if (flag == {flag}) return Response::write({identifier(switch)}, Response::success_code(), write_error);"
    yield """        }
        const auto invoke = [&]() -> Response {
            try {
                return dispatch(argc, argv);
            } catch (const detail::OptionError& error) {
                return Response::failure(error.id, error.what());
            } catch (...) {
                return Response::failure(ErrorId::InternalError, "The command could not produce a valid response.");
            }
        };
        const Response response = invoke();
        return Response::write(response.line_, response.code_, write_error);
    }

private:
    inline static std::atomic_flag started = ATOMIC_FLAG_INIT;

    Response dispatch(int argc, const char* const* argv) {"""
    yield from dispatch(contract, commands)
    yield """    }
};

inline int run(int argc, const char* const* argv, Commands&& commands) {
    return commands.run(argc, argv);
}
}"""


# C++17 runtime embedded in the generated header. The executable is self-contained.
RESPONSE = r"""#include <atomic>
#include <cmath>
#include <cstdio>
#include <stdexcept>
#include <string>
#include <string_view>
#include <utility>

namespace cli_contract {

enum class ErrorId;
struct Commands;

class [[nodiscard]] Response final {
public:
    static Response success(nlohmann::json::object_t result) {
        return Response(std::move(result), nullptr, success_code());
    }

    static Response empty() {
        return Response(nullptr, nullptr, success_code());
    }

    static Response failure(ErrorId id, std::string_view message) {
        if (message.find_first_not_of(" \r\n\t") == std::string_view::npos) {
            throw std::invalid_argument("An error message is required.");
        }
        const auto error = lookup(id);
        return Response(nullptr, {{"id", error.name}, {"message", message}}, error.code);
    }

private:
    friend struct Commands;
    struct Error { const char* name; int code; };

    // Generated from the embedded error registry.
    static Error lookup(ErrorId);
    static int success_code();

    const std::string line_;
    const int code_;

    static void validate(const nlohmann::json& value) {
        if (value.is_discarded() || value.is_binary()
                || (value.is_number_float() && !std::isfinite(value.get<double>()))) {
            throw std::invalid_argument("The result contains a non-JSON value.");
        }
        if (value.is_structured()) {
            for (const auto& item : value) validate(item);
        }
    }

    static std::string serialize(const nlohmann::json& result, const nlohmann::json& error) {
        validate(result);
        return nlohmann::ordered_json{{"result", result}, {"error", error}}.dump() + '\n';
    }

    Response(const nlohmann::json& result, const nlohmann::json& error, int code)
        : line_(serialize(result, error)), code_(code) {}

    static int write(std::string_view bytes, int code, int write_error) {
        if (std::fwrite(bytes.data(), 1, bytes.size(), stdout) != bytes.size() || std::fflush(stdout)) {
            return write_error;
        }
        return code;
    }
};

}"""


ARGUMENTS = r"""#include <algorithm>
#include <cstdint>
#include <regex>
#include <variant>

namespace cli_contract::detail {

using Json = nlohmann::ordered_json;

struct OptionError : std::runtime_error {
    ErrorId id;

    explicit OptionError(const std::string& message, ErrorId code = ErrorId::InvalidOptions)
        : std::runtime_error(message), id(code) {}
};

inline const std::string& text(const Json& value) {
    return value.get_ref<const std::string&>();
}

inline bool contains(const Json& list, const Json& value) {
    return std::find(list.begin(), list.end(), value) != list.end();
}

template<class T>
std::variant<T, std::string_view> value_or_literal(const Json& value) {
    if (value.is_string()) return std::string_view(text(value));
    return value.get<T>();
}

// The shortest decimal for the parsed value must represent the original input.
inline bool exact_decimal(std::string_view token, double value) {
    if (token.find('.') != token.npos) {
        while (token.back() == '0') token.remove_suffix(1);
        if (token.back() == '.') token.remove_suffix(1);
    }
    if (std::trunc(value) == value) return token == std::to_string(static_cast<std::int64_t>(value));

    // Floating-point std::to_chars requires macOS 13.3. Use the bundled JSON
    // writer and expand its scientific notation to the CLI's decimal syntax.
    auto decimal = Json(value).dump();
    const auto exponent = decimal.find('e');
    if (exponent != decimal.npos) {
        const int point = 1 + std::stoi(decimal.substr(exponent + 1));
        decimal.resize(exponent);
        if (decimal.size() > 1) decimal.erase(1, 1);
        if (point <= 0) decimal = "0." + std::string(-point, '0') + decimal;
        else decimal.insert(point, 1, '.');
    }
    return token == decimal;
}

class Arguments {
    const Json rules = Json::parse(grammar_json);
    const std::string& prefix = text(rules.at("prefix"));
    Json* group = nullptr;

    OptionError order_error(int argc, const char* const* argv, int index, const std::string& expected) const {
        const auto& orders = rules.at("orders");
        const auto* order = &orders.at("");
        // The mismatch can precede the selector. Look only in flag positions.
        const auto selector = prefix + "type";
        for (int i = 1; i + 1 < argc; i += 2) {
            if (argv[i] == selector && orders.contains(argv[i + 1])) {
                order = &orders.at(argv[i + 1]);
                break;
            }
        }
        auto message = text(rules.at("invalid-option-order").at("message"));
        const auto replace = [&](std::string_view key, const std::string& value) {
            message.replace(message.find(key), key.size(), value);
        };
        replace("{position}", std::to_string(values.size() + 1));
        replace("{expected}", expected);
        replace("{order}", text(*order));
        replace("{received}", argv[index][0] == prefix.front() ? argv[index] : "a positional argument");
        return OptionError(message);
    }

    Json decode(const std::string& flag, const std::string& token, const Json& option) const {
        const auto& kind = text(option.at("type"));
        const auto literals = option.find("allowed-literals");
        if (literals != option.end() && contains(*literals, token)) return token;
        const auto& patterns = rules.at("patterns");
        if (kind == "string" || kind == "directory-path") {
            if (token.empty()) throw OptionError(flag + " requires a nonempty value.");
            return token;
        }
        if (patterns.contains(kind)) {
            if (std::regex_match(token, std::regex(text(patterns.at(kind))))) return token;
        } else if (kind == "boolean") {
            const auto& words = rules.at(kind);
            if (words.contains(token)) return words.at(token);
        } else if (std::regex_match(token, std::regex(text(rules.at(kind))))) {
            const auto parsed = Json::parse(token, nullptr, false);
            if (!parsed.is_number() || parsed > rules.at("max-safe-integer")) {
                throw OptionError(flag + " exceeds the safe numeric range.");
            }
            if (kind == "integer" && parsed.is_number_integer()) return parsed.get<std::int64_t>();
            const auto number = parsed.get<double>();
            if (kind == "number" && std::isfinite(number) && exact_decimal(token, number)) return number;
        }
        std::string alternatives;
        if (literals != option.end()) {
            alternatives = literals->size() == 1 ? " or " + literals->front().dump() : " or one of " + literals->dump();
        }
        throw OptionError(flag + " requires a valid " + kind + " value" + alternatives + ".");
    }

    void check(const Json& option) const {
        const auto& name = text(option.at("name"));
        const auto& value = values.at(name);
        if (option.contains("allowed-literals") && contains(option.at("allowed-literals"), value)) return;
        for (const std::string key : {"minimum", "maximum"}) {
            if (!option.contains(key)) continue;
            const auto& limit = option.at(key);
            if (!limit.is_number()) throw OptionError("Invalid " + key + " for " + prefix + name + ".");
            if (value.is_number() && (key == "minimum" ? value < limit : value > limit)) {
                throw OptionError(prefix + name + " " + key + " is " + limit.dump() + ".");
            }
        }
        if (option.contains("allowed-values")) {
            const auto& allowed = option.at("allowed-values");
            if (!allowed.is_array() || !contains(allowed, value)) {
                throw OptionError(prefix + name + " must be one of " + allowed.dump() + ".");
            }
        }
    }

    void check_output(const Json& formats) const {
        const auto& path = text(values.at("output"));
        const auto dot = path.rfind('.');
        if (formats.is_array() && dot != path.npos && dot != 0 && path[dot - 1] != '/') {
            auto suffix = path.substr(dot + 1);
            for (auto& ch : suffix) {
                if (ch >= 'A' && ch <= 'Z') ch += 'a' - 'A';
            }
            if (contains(formats, suffix)) return;
        }
        throw OptionError(prefix + "output requires a file extension from " + formats.dump() + ".");
    }

public:
    std::vector<std::string> operands;
    std::string subcommand;
    Json document = Json::parse(contract_json);
    Json values = Json::object();

    void parse_form(int argc, const char* const* argv) {
        const auto& forms = document.at("forms");
        std::vector<std::string> names;
        bool literal = false;
        for (int i = 1; i < argc; ++i) {
            std::string word(argv[i]);
            if (word.empty()) throw OptionError("Expected a nonempty argument.");
            if (!literal && word == "--") { literal = true; continue; }
            if (!literal && word.front() == '-' && !(word.size() > 1 && word[1] >= '0' && word[1] <= '9')) {
                if (!contains(rules.at("flags"), word))
                    throw OptionError("Unknown option '" + word + "'. Run --help for usage.", ErrorId::UnknownOption);
                auto name = word.substr(prefix.size());
                if (values.contains(name)) throw OptionError("Repeated option " + word + ".");
                if (++i >= argc || !*argv[i] || std::string_view(argv[i]).substr(0,2) == "--")
                    throw OptionError("Missing separate value for " + word + ".");
                const auto& options = document.at("options");
                auto field = std::find_if(options.begin(), options.end(), [&](const Json& f){return f.at("name") == name;});
                if (field == options.end()) throw OptionError("Unexpected option " + word + ".");
                values[name] = decode(word, argv[i], *field);
                check(*field);
                names.push_back(name);
            } else if (!literal && operands.empty() && subcommand.empty() &&
                       std::any_of(forms.begin(), forms.end(), [&](const Json& f){return f.value("subcommand", "") == word;})) {
                subcommand = word;
            } else {
                operands.push_back(word);
            }
        }
        for (const auto& form : forms) {
            if (form.value("subcommand", "") != subcommand) continue;
            auto count = form.contains("operands") ? form.at("operands").size() : 0;
            if (operands.size() < count || (operands.size() > count && !form.value("variadic", false))) continue;
            if (form.value("required-options", std::vector<std::string>{}) == names) return;
        }
        throw OptionError("Expected all arguments in the order shown by --help.");
    }

    Arguments(int argc, const char* const* argv) {
        for (int i = 1; i < argc; ++i) {
            const std::string token(argv[i]);
            try {
                (void)Json(token).dump();
            } catch (const Json::type_error&) {
                throw OptionError("Arguments must be valid UTF-8.");
            }
            if (document.contains("forms")) continue;
            if (token.empty() || token.front() != prefix.front()) continue;
            if (contains(rules.at("switches"), token)) throw OptionError("Use " + token + " alone.");
            if (i % 2 == 1 && !contains(rules.at("flags"), token)) {
                auto message = text(rules.at("unknown-option").at("message"));
                message.replace(message.find("{option}"), sizeof("{option}") - 1, token);
                throw OptionError(message, ErrorId::UnknownOption);
            }
        }

        if (document.contains("forms")) { parse_form(argc, argv); return; }
        int index = 1;
        const std::regex syntax(text(rules.at("value")));
        const auto read = [&](const Json& option) {
            const auto& name = text(option.at("name"));
            const auto flag = prefix + name;
            if (index >= argc) throw OptionError("Missing required option " + flag + ".");
            if (argv[index] != flag) throw order_error(argc, argv, index, flag);
            ++index;
            if (index >= argc || !std::regex_match(argv[index], syntax)) {
                throw OptionError("Missing separate value for " + flag + ".");
            }
            values[name] = decode(flag, argv[index++], option);
        };
        for (auto& item : document.at("options")) {
            if (item.contains("name")) {
                read(item);
            } else if (item.at("when-type") == values.at("type")) {
                group = &item;
                for (const auto& option : item.at("options")) read(option);
                break;
            }
        }
        if (index != argc) throw OptionError("Unexpected argument " + std::string(argv[index]) + ".");
    }

    void resolve_bounds();

    void validate() const {
        if (document.contains("forms")) return;
        for (const auto& item : document.at("options")) {
            if (item.contains("name")) check(item);
        }
        if (group) {
            for (const auto& option : group->at("options")) check(option);
            if (group->contains("allowed-output-formats")) check_output(group->at("allowed-output-formats"));
        }
    }
};

}"""


RESOLVER = r"""#include <JavaScriptCore/JavaScript.h>
#include <memory>

namespace cli_contract::detail {

inline Json evaluate(const Json& payload) {
    using Context = std::unique_ptr<OpaqueJSContext, decltype(&JSGlobalContextRelease)>;
    using String = std::unique_ptr<OpaqueJSString, decltype(&JSStringRelease)>;
    const Context context(JSGlobalContextCreate(nullptr), JSGlobalContextRelease);
    if (!context) throw std::runtime_error("Cannot create a JSONata context.");

    const auto script = [&](const char* source) {
        const String code(JSStringCreateWithUTF8CString(source), JSStringRelease);
        auto value = JSEvaluateScript(context.get(), code.get(), nullptr, nullptr, 1, nullptr);
        if (!value) throw std::runtime_error("Cannot evaluate the embedded JSONata resolver.");
        return value;
    };
    // Only the bundled resolver is executable. Both expressions and argv are JSON data.
    const String data(JSStringCreateWithUTF8CString(payload.dump().c_str()), JSStringRelease);
    const auto input = JSValueMakeFromJSONString(context.get(), data.get());
    const auto function = JSValueToObject(context.get(), script(resolver_source().c_str()), nullptr);
    if (!input || !function || !JSObjectCallAsFunction(context.get(), function, nullptr, 1, &input, nullptr)) {
        throw std::runtime_error("Cannot run the JSONata resolver.");
    }
    const String reply(JSValueToStringCopy(context.get(), script("response"), nullptr), JSStringRelease);
    if (!reply) throw std::runtime_error("Missing JSONata response.");
    std::string buffer(JSStringGetMaximumUTF8CStringSize(reply.get()), '\0');
    const auto length = JSStringGetUTF8CString(reply.get(), buffer.data(), buffer.size());
    if (!length) throw std::runtime_error("Invalid JSONata response.");
    buffer.resize(length - 1);
    auto response = Json::parse(buffer);
    if (response.contains("error")) throw OptionError(text(response.at("error")));
    return std::move(response.at("results"));
}

inline void Arguments::resolve_bounds() {
    auto options = evaluate(Json{{"document", document}, {"values", values}});
    group->at("options") = std::move(options);
}

}"""

ENTRY = r"""
template<class Handler>
int run(int argc, const char* const* argv, Handler handler) {
    const auto write = [](std::string_view bytes, int status) {
        return std::fwrite(bytes.data(), 1, bytes.size(), stdout) == bytes.size() && !std::fflush(stdout) ? status : 1;
    };
    if (argc == 2 && std::string_view(argv[1]) == "--help") return write(help, 0);
    if (argc == 2 && std::string_view(argv[1]) == "--describe") return write(describe, 0);
    try {
        detail::Arguments args(argc, argv);
        args.validate();
        return handler(Input{args.values, args.operands, args.subcommand});
    } catch (const detail::OptionError& e) {
        const auto id = e.id == ErrorId::UnknownOption ? "unknown-option" : "invalid-options";
        detail::Json error = {{"id", id}, {"message", e.what()}};
        return write(detail::Json{{"result", nullptr}, {"error", error}}.dump() + "\n", 2);
    }
}
}
"""


def generate(directory):
    (directory / "contract.hpp").write_text("\n".join(header(Contract())) + "\n", encoding="utf-8")


if __name__ == "__main__":
    generate(Path(sys.argv[1]))
