#!/usr/bin/env python3
"""Emit the current project's self-contained C++17 contract header on stdout."""

import json
from pathlib import Path
import sys

sys.dont_write_bytecode = True
ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT / "lint"))

from helpers.command import ERRORS, EXIT_CODES, GRAMMAR
from helpers.contract import Contract
from helpers.discovery import discovery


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


def header(contract):
    yield from response_header()
    yield """#include <algorithm>
#include <cstdint>
#include <functional>
#include <iterator>

namespace cli_contract {"""
    for switch in GRAMMAR["switches"]:
        value = discovery(contract, switch)
        yield f"inline constexpr std::string_view {identifier(switch)} ="
        for line in value.splitlines(keepends=True):
            yield "    " + json.dumps(line, ensure_ascii=False)
        yield ";"

    # A name change must break the signature even when both values have the same scalar type.
    flags = sorted(contract.names - GRAMMAR["switches"].keys())
    for flag in flags:
        yield f"template<class T> struct arg_{identifier(flag)} {{ T value; }};"

    yield "\nstruct Commands {\n    virtual ~Commands() = default;"
    for name, (fields, _) in contract.branches.items():
        if name in GRAMMAR["switches"]:
            continue
        arguments = [f'arg_{identifier(key)}<{TYPES[field["type"]]}>' for key, field in fields.items()]
        yield f"    virtual Response run_{identifier(name)}(\n        " + ",\n        ".join(arguments) + ") = 0;"

    yield """
    int run(int argc, const char* const* argv, const std::function<Response()>& dispatch) {
        if (started.test_and_set()) return Response::lookup(ErrorId::InternalError).code;
        const int write_error = Response::lookup(ErrorId::OutputFailed).code;
        if (argc == 2) {
            const std::string_view flag(argv[1]);"""
    for switch in GRAMMAR["switches"]:
        flag = json.dumps(GRAMMAR["prefix"] + switch)
        yield f"            if (flag == {flag}) return Response::write({identifier(switch)}, Response::success_code(), write_error);"
    yield """        }
        const auto invoke = [&]() -> Response {
            try {"""
    names = ", ".join(json.dumps(GRAMMAR["prefix"] + flag) for flag in flags)
    yield f"                constexpr std::string_view flags[] = {{{names}}};"
    yield """                for (int i = 1; i < argc; ++i) {
                    const std::string_view token(argv[i]);
                    if (token.empty() || token.front() != '-') continue;"""
    for switch in GRAMMAR["switches"]:
        flag = json.dumps(GRAMMAR["prefix"] + switch)
        yield f'                    if (token == {flag}) return Response::failure(ErrorId::InvalidOptions, "Use {GRAMMAR["prefix"]}{switch} alone.");'
    yield "                    if (std::find(std::begin(flags), std::end(flags), token) == std::end(flags)) {"
    before, after = GRAMMAR["unknown-option"]["message"].split("{option}")
    yield f'                        return Response::failure(ErrorId::UnknownOption, {json.dumps(before)} + std::string(token) + {json.dumps(after)});'
    yield """                    }
                }
                return dispatch();
            } catch (...) {
                return Response::failure(ErrorId::InternalError, "The command could not produce a valid response.");
            }
        };
        const Response response = invoke();
        return Response::write(response.line_, response.code_, write_error);
    }

private:
    inline static std::atomic_flag started = ATOMIC_FLAG_INIT;
};
}"""


if __name__ == "__main__":
    try:
        if len(sys.argv) != 1:
            raise ValueError("Run from the CLI project directory without arguments.")
        print("\n".join(header(Contract.from_root(Path.cwd()))))
    except (OSError, ValueError) as error:
        sys.exit(f"ERROR  {error}")
