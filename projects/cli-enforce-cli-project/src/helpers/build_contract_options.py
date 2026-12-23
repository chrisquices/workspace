"""Translate ordered CLI options and bind their typed values for one invocation."""

import re

from helpers.parse_cli_arguments import GRAMMAR, flag_name
from helpers.resolve_contract_expressions import Expression, resolve


def declared_options(document):
    items = document.get("options") if isinstance(document, dict) else None
    if not isinstance(items, list):
        return
    for index, entry in enumerate(items):
        if not isinstance(entry, dict):
            continue
        path = ("options", index)
        if "name" in entry:
            yield path, entry
        elif isinstance(entry.get("options"), list):
            for offset, option in enumerate(entry["options"]):
                if isinstance(option, dict):
                    yield (*path, "options", offset), option


def prepare(document):
    pending = [(*path, "value") for path, _ in declared_options(document)]
    return resolve(document, pending=pending)


def command_bindings(document, branch):
    inactive = {index for index, item in enumerate(document["options"])
                if "when-type" in item and item["when-type"] != branch}

    def active(path):
        return len(path) < 2 or path[0] != "options" or path[1] not in inactive

    paths = {}
    pending = []
    for path, item in declared_options(document):
        if active(path):
            paths[item["name"]] = (*path, "value")
        else:
            pending.append((*path, "value"))
    return paths, pending, active


def bind_values(document, branch, values):
    paths, pending, active = command_bindings(document, branch)
    inputs = [(path, values[name]) for name, path in paths.items() if name in values]
    return resolve(document, pending=pending, inputs=inputs, active=active)


def field_schema(option, shared_types):
    kind = option["type"]
    if isinstance(kind, Expression) or isinstance(option["name"], Expression):
        raise ValueError("Option names and types must resolve before parsing arguments.")
    field = dict(shared_types.get(kind, {"type": kind}))
    for key in ("minimum", "maximum", "allowed-values"):
        if key in option and not isinstance(option[key], Expression):
            field["enum" if key == "allowed-values" else key] = option[key]
    if "allowed-literals" in option:
        literals = option["allowed-literals"]
        if isinstance(literals, Expression) or any(isinstance(word, Expression) for word in literals):
            raise ValueError("Allowed literals must resolve before parsing arguments.")
        if kind == "boolean" and any(word in GRAMMAR["boolean"] for word in literals):
            raise ValueError("A boolean literal cannot also be a boolean value.")
        return {"anyOf": [field, {"type": "string", "enum": literals}]}
    return field


def branches(document, shared_types):
    common = []
    groups = {}
    for entry in document["options"]:
        if "name" in entry:
            if groups:
                raise ValueError("Declare global options before the first when-type.")
            common.append(entry)
        else:
            name = entry["when-type"]
            if isinstance(name, Expression) or name in groups or name in GRAMMAR["switches"]:
                raise ValueError(f"Invalid or duplicate when-type {name!r}.")
            constants = entry.get("constants", {})
            if isinstance(constants, Expression):
                raise ValueError("Constants must resolve before parsing arguments.")
            for key, value in constants.items():
                if type(value) is not int or abs(value) > GRAMMAR["max-safe-integer"]:
                    raise ValueError(f"{name}.{key} must resolve to a safe integer before parsing arguments.")
            groups[name] = entry
    if groups and not any(option["name"] == "type" and option["type"] == "string" for option in common):
        raise ValueError("Declare a string --type before using when-type.")
    for name, group in (groups or {"run": {}}).items():
        fields = {}
        for option in [*common, *group.get("options", [])]:
            key = flag_name(GRAMMAR["prefix"] + option["name"])
            if key in fields or key in GRAMMAR["switches"]:
                raise ValueError(f"Duplicate or reserved option --{key} in {name}.")
            fields[key] = field_schema(option, shared_types)
        if groups:
            fields["type"]["const"] = name
        formats = group.get("allowed-output-formats")
        if formats and not isinstance(formats, Expression):
            if fields.get("output", {}).get("type") != "string":
                raise ValueError("allowed-output-formats needs an output path.")
            suffixes = "|".join(re.escape(extension) for extension in formats)
            fields["output"]["allOf"] = [{"pattern": rf"(?i)[^/]\.(?:{suffixes})\Z"}]
        yield name, {"type": "object", "properties": fields, "required": list(fields),
                     "additionalProperties": False}
