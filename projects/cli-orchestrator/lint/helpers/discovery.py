"""Render the two discovery commands from the same contract used for parsing."""

import json
import re

from helpers.command import CONTINUATION, GRAMMAR, STYLE
from helpers.contract import read_yaml
from helpers.expressions import Expression


def json_value(value):
    if isinstance(value, Expression):
        return {"!jsonata": str(value)}
    if isinstance(value, list):
        return [json_value(item) for item in value]
    if isinstance(value, dict):
        return {key: json_value(item) for key, item in value.items()}
    return value


def describe(contract):
    source, _, _ = read_yaml(contract.path)
    return json.dumps(json_value(source), ensure_ascii=False, allow_nan=False, indent=2) + "\n"


def constraint(value, group):
    if isinstance(value, Expression):
        path = re.escape(f'options[`when-type`="{group}"].') if group else ""
        return re.sub(path + r'options\[name="([a-z0-9-]+)"\]\.value',
                      lambda match: GRAMMAR["prefix"] + match[1], value)
    return json.dumps(value, ensure_ascii=False)


def option_help(option, group=None):
    kind = option["type"]
    if "allowed-literals" in option:
        kind += " | " + " | ".join(constraint(word, group) for word in option["allowed-literals"])
    limits = []
    for key, label in (("minimum", "min"), ("maximum", "max"), ("allowed-values", "values")):
        if key in option:
            limits.append(f"{label} {constraint(option[key], group)}")
    suffix = " (" + ", ".join(limits) + ")" if limits else ""
    return f'{GRAMMAR["prefix"]}{option["name"]} <{kind}>  {option["description"]}{suffix}'


def help_text(contract):
    metadata = contract.document["metadata"]
    indent = STYLE["indent"]
    prefix = GRAMMAR["prefix"]
    lines = [metadata["title"], metadata["description"], "", "Usage",
             indent + contract.executable + " <options in the order shown>", "",
             indent + ("Supply all global options followed by every option for the selected type."
                       if contract.groups else "Supply all options in order."),
             indent + "Use each discovery switch on its own.", "", "Options"]
    for flag, description in GRAMMAR["switches"].items():
        lines.append(f"{indent}{prefix}{flag}  {description}")
    lines.append("")
    for entry in contract.document["options"]:
        if "name" in entry:
            lines.append(indent + option_help(entry))
            continue
        heading = f'{indent}When {prefix}type "{entry["when-type"]}"'
        if "input-media-type" in entry:
            heading += f'    Input {entry["input-media-type"]}'
        if "allowed-output-formats" in entry:
            heading += '    Output ' + ', '.join(entry["allowed-output-formats"])
        for key, value in entry.get("constants", {}).items():
            heading += f"    {key.replace('-', ' ').capitalize()} {value}"
        lines.extend(["", heading])
        lines.extend(2 * indent + option_help(option, entry["when-type"]) for option in entry["options"])
    lines.extend(["", "Examples"])
    for flag in GRAMMAR["switches"]:
        lines.extend([indent + contract.executable + CONTINUATION, 2 * indent + prefix + flag, ""])
    return "\n".join(lines)


def discovery(contract, switch):
    render = {"help": help_text, "describe": describe}
    if render.keys() != GRAMMAR["switches"].keys():
        raise ValueError("Every discovery switch must have exactly one renderer.")
    return render[switch](contract)
