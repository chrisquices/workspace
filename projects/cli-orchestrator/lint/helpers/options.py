"""Translate ordered CLI options and bind their typed values for one invocation."""

import re

from helpers.command import GRAMMAR, flag_name
from helpers.expressions import Expression, resolve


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


def bind_values(document, branch, values):
    inactive = {index for index, item in enumerate(document["options"])
                if "when-type" in item and item["when-type"] != branch}

    def active(path):
        return len(path) < 2 or path[0] != "options" or path[1] not in inactive

    inputs = [((*path, "value"), values[item["name"]]) for path, item in declared_options(document)
              if active(path) and item["name"] in values]
    return resolve(document, inputs=inputs, active=active)


def field_schema(option):
    kind = option["type"]
    if isinstance(kind, Expression) or isinstance(option["name"], Expression):
        raise ValueError("Option names and types must resolve before parsing arguments.")
    field = {"type": "string", "minLength": 1} if kind == "file-path" else {"type": kind}
    for key in ("minimum", "maximum", "allowed-values"):
        if key in option and not isinstance(option[key], Expression):
            field["enum" if key == "allowed-values" else key] = option[key]
    return field


def branches(document):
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
            groups[name] = entry
    if groups and not any(option["name"] == "type" for option in common):
        raise ValueError("Declare --type before using when-type.")
    for name, group in (groups or {"run": {}}).items():
        fields = {}
        required = []
        for option in [*common, *group.get("options", [])]:
            key = flag_name(GRAMMAR["prefix"] + option["name"])
            if key in fields or key in GRAMMAR["switches"]:
                raise ValueError(f"Duplicate or reserved option --{key} in {name}.")
            fields[key] = field_schema(option)
            if option.get("required", True) is True:
                required.append(key)
        if groups:
            fields["type"]["const"] = name
        formats = group.get("allowed-output-formats")
        if formats and not isinstance(formats, Expression):
            if "output" not in fields:
                raise ValueError("allowed-output-formats needs an output option.")
            suffixes = "|".join(re.escape(extension) for extension in formats)
            fields["output"]["pattern"] = rf"(?i)[^/]\.(?:{suffixes})\Z"
        binding = {"action": "run", "examples": []}
        media = group.get("input-media-type")
        if media and not isinstance(media, Expression):
            binding["input-kind"] = media
        yield name, {"type": "object", "properties": fields, "required": required,
                     "additionalProperties": False, "x-cli": binding}
