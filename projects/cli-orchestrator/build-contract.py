#!/usr/bin/env python3
"""Emit the current project's C++17 contract header on stdout at build time."""

import json
from pathlib import Path
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent / "lint"))

from helpers.command import EXIT_CODES, GRAMMAR
from helpers.contract import Contract
from helpers.discovery import discovery


TYPES = {"string": "std::string_view", "boolean": "bool", "number": "double", "integer": "std::int64_t"}


def identifier(name):
    return name.replace("-", "_")


def header(contract):
    yield """#pragma once
#include <cstdint>
#include <iostream>
#include <optional>
#include <string_view>

namespace cli_contract {"""
    for switch in GRAMMAR["switches"]:
        value = discovery(contract, switch)
        yield f"inline constexpr std::string_view {identifier(switch)} ="
        for line in value.splitlines(keepends=True):
            yield "    " + json.dumps(line, ensure_ascii=False)
        yield ";"

    # A name change must break the signature even when both values have the same scalar type.
    for flag in sorted(contract.names - GRAMMAR["switches"].keys()):
        yield f"template<class T> struct arg_{identifier(flag)} {{ T value; }};"

    yield "\nstruct Commands {\n    virtual ~Commands() = default;"
    for name, (fields, _) in contract.branches.items():
        if name in GRAMMAR["switches"]:
            continue
        arguments = [f'arg_{identifier(key)}<{TYPES[field["type"]]}>' for key, field in fields.items()]
        yield f"    virtual int run_{identifier(name)}(\n        " + ",\n        ".join(arguments) + ") = 0;"
    yield "    std::optional<int> print_discovery(int argc, const char* const* argv) const;\n};"
    yield """
inline std::optional<int> Commands::print_discovery(int argc, const char* const* argv) const {
    if (argc != 2) return std::nullopt;
    const std::string_view flag(argv[1]);"""
    for switch in GRAMMAR["switches"]:
        flag = json.dumps(GRAMMAR["prefix"] + switch)
        yield f"    if (flag == {flag}) {{"
        yield f"        std::cout << {identifier(switch)};"
        yield f'        return {EXIT_CODES["success"]};'
        yield "    }"
    yield "    return std::nullopt;\n}"

    yield "}"


if __name__ == "__main__":
    try:
        if len(sys.argv) != 1:
            raise ValueError("Run from the CLI project directory without arguments.")
        print("\n".join(header(Contract.from_root(Path.cwd()))))
    except (OSError, ValueError) as error:
        sys.exit(f"ERROR  {error}")
