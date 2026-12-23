#!/usr/bin/env python3
"""Generate one CLI's contract.hpp and pass it to the project's own build script."""

import hashlib
import json
from pathlib import Path
import subprocess
import sys
import tempfile


TOOL = Path(__file__).resolve().parents[1]
ROOT = TOOL.parents[1]
HELPER_ROOT = TOOL.parent / "check-cli-projects"
VENDOR = ROOT / "vendor" / "cli-projects"
sys.path[:0] = [str(HELPER_ROOT), str(VENDOR)]

try:
    from helpers.command import ERRORS, EXIT_CODES, GRAMMAR, executable_name
    from helpers.contract import Contract, contract_schema
    from helpers.discovery import discovery
    from helpers.expressions import expression_tags
    from helpers.options import command_bindings, declared_options
except ModuleNotFoundError as error:
    sys.exit(f"{error}. Install the CLI dependencies from tooling/check-cli-projects/config/requirements.txt.")


def build(name):
    projects = ROOT / "projects"
    project = projects / name
    if project.name != name or projects.is_symlink() or project.is_symlink() or not project.is_dir():
        raise ValueError("Expected an immediate CLI directory under projects/.")
    executable_name(project)
    script = project / "tools" / "build.py"
    if script.parent.is_symlink() or script.is_symlink() or not script.is_file():
        raise ValueError(f"Expected a regular projects/{name}/tools/build.py.")

    # Finish generation before invoking the project. A partial header must never start a build.
    contract = Contract.from_root(project)
    data = "\n".join(header(contract)) + "\n"
    return subprocess.run([sys.executable, "-B", "tools/build.py"], cwd=project, input=data.encode("utf-8")).returncode


def json_dependency(relative, checksum):
    """Cache the pinned single header and its notice outside project source trees."""
    version = "3.12.0"
    cache = VENDOR / f"nlohmann-json-{version}"
    target = cache / Path(relative).name
    if target.is_file():
        data = target.read_bytes()
    else:
        url = f"https://raw.githubusercontent.com/nlohmann/json/v{version}/{relative}"
        data = subprocess.check_output(["curl", "-q", "--proto", "=https", "--proto-redir", "=https",
                                        "-fsSL", "--retry", "2", "--max-time", "90", url])
    if hashlib.sha256(data).hexdigest() != checksum:
        raise ValueError(f"Checksum mismatch for {target.name}.")
    if not target.exists():
        cache.mkdir(parents=True, exist_ok=True)
        with tempfile.TemporaryDirectory(dir=cache) as directory:
            partial = Path(directory) / target.name
            partial.write_bytes(data)
            partial.replace(target)
    return data.decode("utf-8")


def resolver_source():
    # JavaScriptCore receives only the evaluator and its library. No Node.js code runs in the CLI.
    library = ROOT / "node_modules" / "jsonata"
    evaluator = subprocess.check_output([
        "node", "--input-type=module", "--eval",
        'import { resolveDocument } from "./helpers/resolve-expressions.js"; process.stdout.write(resolveDocument.toString());',
    ], cwd=HELPER_ROOT, text=True)
    wrapper = """(function (input) {
    resolveDocument(input).then(
        results => { globalThis.response = JSON.stringify({ results }); },
        error => { globalThis.response = JSON.stringify({ error: error.message }); }
    );
})"""
    return "\n".join([(library / "jsonata.min.js").read_text(encoding="utf-8"), evaluator, wrapper])


TYPES = {"string": "std::string_view", "boolean": "bool", "number": "double", "integer": "std::int64_t"}


def identifier(name):
    return name.replace("-", "_")


def response_header():
    ids = {name: "".join(part.capitalize() for part in name.split("-")) for name in ERRORS}
    if len(set(ids.values())) != len(ids):
        raise ValueError("Error IDs must have distinct C++ names.")
    library = json_dependency("single_include/nlohmann/json.hpp",
                              "aaf127c04cb31c406e5b04a63f1ae89369fccde6d8fa7cdda1ed4f32dfc5de63")
    license_text = json_dependency("LICENSE.MIT",
                                   "46a65cffd1ea955132d95a8dd921640714a8d6b537d2e4e482d31145ae95b603")
    yield "#pragma once"
    yield library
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
    shared = contract_schema().schema["$defs"]
    kinds = {option["type"] for _, option in declared_options(contract.document)}
    grammar = {key: GRAMMAR[key] for key in ("prefix", "value", "integer", "number", "boolean",
                                             "max-safe-integer", "unknown-option", "invalid-option-order")}
    grammar["orders"] = {"": contract.required_order()}
    grammar["orders"].update({name: contract.required_order(name) for name in contract.groups})
    grammar["flags"] = [GRAMMAR["prefix"] + name for name in flags]
    grammar["switches"] = [GRAMMAR["prefix"] + name for name in GRAMMAR["switches"]]
    grammar["patterns"] = {name: shared[name]["pattern"] for name in sorted(kinds) if name in shared}
    yield "namespace cli_contract::detail {"
    yield f"inline constexpr char grammar_json[] = {json_literal(grammar)};"
    yield f"inline constexpr char contract_json[] = {json_literal(contract.document)};"
    yield "}"
    yield ARGUMENTS
    if not contract.dynamic:
        return

    yield "namespace cli_contract::detail {"
    notice = ROOT / "node_modules" / "jsonata" / "LICENSE"
    license_text = "JSONata, Copyright IBM Corp. 2016, 2017, 2018. All rights reserved.\n" + notice.read_text(encoding="utf-8")
    yield f"[[gnu::used]] inline constexpr char jsonata_license[] = {json.dumps(license_text)};"
    yield "inline std::string resolver_source() {"
    yield "    std::string source;"
    source = resolver_source()
    # Keep each UTF-8 literal below the C++17 string literal size limit.
    yield f"    source.reserve({len(source.encode('utf-8'))});"
    for index in range(0, len(source), 16000):
        yield f"    source += {json.dumps(source[index:index + 16000], ensure_ascii=False)};"
    yield "    return source;\n}\n}"
    yield RESOLVER


def bindings(contract, branch):
    paths, pending, active = command_bindings(contract.document, branch)
    tags = expression_tags(contract.document, active)
    if any(tag["active"] for tag in tags):
        return json_literal(dict(paths=paths, pending=pending, tags=tags))


def argument_type(key, field):
    if "anyOf" in field:
        native = TYPES[field["anyOf"][0]["type"]]
        return f"arg_{identifier(key)}<std::variant<{native}, std::string_view>>"
    return f'arg_{identifier(key)}<{TYPES[field["type"]]}>'


def argument_value(key, field):
    value = f'args.values.at("{key}")'
    if "anyOf" in field:
        native = TYPES[field["anyOf"][0]["type"]]
        return f"detail::value_or_literal<{native}>({value})"
    if field["type"] == "string":
        return f"{value}.get_ref<const std::string&>()"
    return f'{value}.get<{TYPES[field["type"]]}>()'


def dispatch(contract, commands):
    yield "        detail::Arguments args(argc, argv);"
    for name, fields in commands.items():
        if contract.groups:
            yield f'        if (args.values.at("type") == "{name}") {{'
        else:
            yield "        {"
        if contract.dynamic:
            plan = bindings(contract, name)
            if plan:
                yield f"            detail::resolve(args.document, args.values, {plan});"
        yield "            args.validate();"
        yield f"            return run_{identifier(name)}("
        args = [f"{argument_type(key, field)}{{{argument_value(key, field)}}}" for key, field in fields.items()]
        yield "                " + ",\n                ".join(args) + ");"
        yield "        }"
    if contract.groups:
        yield f'        throw detail::OptionError("Invalid value for {GRAMMAR["prefix"]}type.");'


def header(contract):
    yield from response_header()
    flags = sorted(contract.names - GRAMMAR["switches"].keys())
    commands = {name: fields for name, (fields, _) in contract.branches.items()
                if name not in GRAMMAR["switches"]}
    yield from parser_header(contract, flags)
    yield "namespace cli_contract {"
    for switch in GRAMMAR["switches"]:
        value = discovery(contract, switch)
        yield f"inline constexpr std::string_view {identifier(switch)} ="
        for line in value.splitlines(keepends=True):
            yield "    " + json.dumps(line, ensure_ascii=False)
        yield ";"

    # A name change must break the signature even when both values have the same scalar type.
    for flag in flags:
        yield f"template<class T> struct arg_{identifier(flag)} {{ T value; }};"

    for branch, group in contract.groups.items():
        if "constants" in group:
            yield f"struct constants_{identifier(branch)} {{"
            for key, value in group["constants"].items():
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
}"""


# C++17 runtime embedded in the generated header. The executable needs no workspace files.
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

    // Defined by build-contract.py from the shared registry.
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
    const Json* group = nullptr;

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
        if (kind == "string") return token;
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
    Json document = Json::parse(contract_json);
    Json values = Json::object();

    Arguments(int argc, const char* const* argv) {
        for (int i = 1; i < argc; ++i) {
            const std::string token(argv[i]);
            try {
                (void)Json(token).dump();
            } catch (const Json::type_error&) {
                throw OptionError("Arguments must be valid UTF-8.");
            }
            if (token.empty() || token.front() != prefix.front()) continue;
            if (contains(rules.at("switches"), token)) throw OptionError("Use " + token + " alone.");
            if (i % 2 == 1 && !contains(rules.at("flags"), token)) {
                auto message = text(rules.at("unknown-option").at("message"));
                message.replace(message.find("{option}"), sizeof("{option}") - 1, token);
                throw OptionError(message, ErrorId::UnknownOption);
            }
        }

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
        for (const auto& item : document.at("options")) {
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

    void validate() const {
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

inline void resolve(Json& document, const Json& values, const char* bindings) {
    auto request = Json::parse(bindings);
    auto inputs = Json::array();
    for (const auto& [name, path] : request.at("paths").items()) {
        inputs.push_back(Json::array({path, values.at(name)}));
    }
    request.erase("paths");
    request["inputs"] = std::move(inputs);
    request["document"] = document;
    const auto results = evaluate(request);
    for (const auto& tag : request.at("tags")) {
        if (tag.at("active") && std::none_of(results.begin(), results.end(), [&](const Json& result) {
                return result.at(0) == tag.at("path");
            })) {
            throw OptionError("An expression requires a value outside the selected options.");
        }
    }
    for (const auto& result : results) {
        auto* target = &document;
        for (const auto& key : result.at(0)) {
            target = key.is_number() ? &target->at(key.get<std::size_t>()) : &target->at(text(key));
        }
        *target = result.at(1);
    }
}

}"""


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit("Usage: composer build:cli-project cli-<name>")
    try:
        sys.exit(build(sys.argv[1]))
    except (OSError, ValueError, RuntimeError, subprocess.CalledProcessError) as error:
        sys.exit(f"CLI build failed: {error}")
