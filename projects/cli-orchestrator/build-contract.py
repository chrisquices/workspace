#!/usr/bin/env python3
"""Emit the current project's self-contained C++17 contract header on stdout."""

import json
from pathlib import Path
import sys

sys.dont_write_bytecode = True
ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT / "lint"))

from helpers.command import ERRORS, EXIT_CODES, GRAMMAR
from helpers.contract import Contract, contract_schema
from helpers.discovery import discovery
from helpers.expressions import engine_source, expression_tags
from helpers.options import command_bindings, declared_options


TYPES = {"string": "std::string_view", "boolean": "bool", "number": "double", "integer": "std::int64_t"}


def identifier(name):
    return name.replace("-", "_")


def response_header():
    ids = {name: "".join(part.capitalize() for part in name.split("-")) for name in ERRORS}
    if len(set(ids.values())) != len(ids):
        raise ValueError("Error IDs must have distinct C++ names.")
    library = (ROOT / "nlohmann/json.hpp").read_text(encoding="utf-8")
    license_text = (ROOT / "nlohmann/LICENSE.MIT").read_text(encoding="utf-8")
    helper = (ROOT / "response.hpp").read_text(encoding="utf-8")
    yield helper.replace('#include "nlohmann/json.hpp"', library)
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
    yield (ROOT / "arguments.hpp").read_text(encoding="utf-8")
    if not contract.dynamic:
        return

    yield "namespace cli_contract::detail {"
    license_text = (ROOT / "jsonata/LICENSE").read_text(encoding="utf-8")
    yield f"[[gnu::used]] inline constexpr char jsonata_license[] = {json.dumps(license_text)};"
    yield "inline std::string engine_source() {"
    yield "    std::string source;"
    source = engine_source().decode("utf-8")
    # Keep each UTF-8 literal below the C++17 string literal size limit.
    yield f"    source.reserve({len(engine_source())});"
    for index in range(0, len(source), 16000):
        yield f"    source += {json.dumps(source[index:index + 16000], ensure_ascii=False)};"
    yield "    return source;\n}\n}"
    yield (ROOT / "jsonata/resolve.hpp").read_text(encoding="utf-8")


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


if __name__ == "__main__":
    try:
        if len(sys.argv) != 1:
            raise ValueError("Run from the CLI project directory without arguments.")
        print("\n".join(header(Contract.from_root(Path.cwd()))))
    except (OSError, ValueError) as error:
        sys.exit(f"ERROR  {error}")
