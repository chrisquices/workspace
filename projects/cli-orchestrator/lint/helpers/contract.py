from contextlib import contextmanager
from copy import deepcopy
from decimal import Decimal
from functools import cache
import json
import math
import re

from jsonschema import Draft202012Validator, SchemaError, ValidationError, validators
from ruamel.yaml import YAML
from ruamel.yaml.error import YAMLError

from helpers.command import (
    CONTINUATION, GRAMMAR, STANDARD, STYLE, executable_name, flag_name, read_command, tokenize, written_commands,
)


@contextmanager
def contract_errors():
    try:
        yield
    except (SchemaError, ValidationError) as error:
        raise ValueError(f"{error.json_path}  {error.message}") from error
    except (KeyError, TypeError, OverflowError, re.error, YAMLError) as error:
        raise ValueError(f"Invalid contract: {error}") from error


def contract_path(root):
    paths = [root / name for name in ("contract.yaml", "contract.yml")]
    paths = [path for path in paths if path.exists() or path.is_symlink()]
    if len(paths) != 1 or paths[0].is_symlink() or not paths[0].is_file():
        raise ValueError("Expected a single regular contract.yaml or contract.yml file")
    return paths[0]


@cache
def read_yaml(path):
    source = path.read_text(encoding="utf-8-sig")
    yaml = YAML(typ="safe", pure=True)
    try:
        tree = yaml.compose(source)
        document = yaml.constructor.construct_document(tree) if tree else None
        json.dumps(document, allow_nan=False)
    except (TypeError, ValueError, YAMLError) as error:
        raise ValueError(f"{path.name}: {error}") from error
    return document, tree, source.splitlines()


def load_yaml(path):
    return read_yaml(path)[0]


@cache
def contract_schema():
    return Draft202012Validator(load_yaml(STANDARD / "cli-contract.schema.yaml"))


def record_fields(record, *, require_all):
    fields = record["properties"]
    required = set(record["required"])
    unknown = required - fields.keys()
    if unknown:
        raise ValueError(f"Declare the required fields in properties: {', '.join(sorted(unknown))}.")
    if require_all and required != fields.keys():
        raise ValueError("List every setting exactly once in required.")
    return fields


def command_names(document):
    commands = [name for name, node in document["definitions"].items()
                if node.get("x-cli", {}).get("action") == "run"]
    if not commands:
        raise ValueError("Define at least one command with x-cli.action set to 'run'.")
    return [*GRAMMAR["switches"], *commands]


def compile_schema(document, executable):
    metadata = document["metadata"]
    names = command_names(document)
    definitions = dict(document["definitions"])
    for name, description in GRAMMAR["switches"].items():
        settings = definitions.get(name, {})
        filters = settings.get("properties", {})
        if filters.keys() & GRAMMAR["switches"].keys():
            raise ValueError(f"Discovery switches cannot be filters for --{name}.")
        option = {"const": True, "description": settings.get("description", description)}
        example = f"{executable}{CONTINUATION}\n{STYLE['indent']}{GRAMMAR['prefix']}{name}"
        definitions[name] = {
            "type": "object",
            "required": [name],
            "properties": {name: option, **filters},
            "additionalProperties": False,
            "x-cli": {"action": name, "examples": [example, *settings.get("examples", [])]},
        }
    return {
        "$id": metadata["id"],
        "title": metadata["title"],
        "description": metadata["description"],
        "type": "object",
        "oneOf": [{"$ref": f"#/$defs/{name}"} for name in names],
        "$defs": {**definitions, "source": document["source"], "runtime": document["runtime"]},
    }


def check_relations(validator, rules, value, schema):
    if isinstance(value, dict):
        if "less-than" in rules:
            left, right = rules["less-than"]
            if left in value and right in value:
                if not validator.is_type(value[left], "number") or not validator.is_type(value[right], "number"):
                    yield ValidationError(f"{left} and {right} must be numeric")
                elif value[left] >= value[right]:
                    yield ValidationError(f"{left} must be less than {right}")
        if "length-equals" in rules:
            items, count = rules["length-equals"]
            if items in value and count in value:
                if not isinstance(value[items], list) or len(value[items]) != value[count]:
                    yield ValidationError(f"{items} length must equal {count}")
    if rules.get("order") == "ascending" and isinstance(value, list):
        if all(validator.is_type(v, "number") for v in value) and value != sorted(value):
            yield ValidationError("Values must be in ascending order")


Validator = validators.extend(Draft202012Validator, {"x-cli": check_relations})


def definition(ref):
    return ref.rsplit("/", 1)[-1]


def local_references(value):
    if isinstance(value, str) and value.startswith("#/$defs/"):
        yield value
    if isinstance(value, (dict, list)):
        for child in value.values() if isinstance(value, dict) else value:
            yield from local_references(child)


def check_links(node, definitions, ancestry=()):
    if not isinstance(node, dict):
        return
    rules = node.get("x-cli", {})
    for ref in (node.get("$ref"), rules.get("file-schema")):
        if ref is not None:
            name = definition(ref)
            if name in ancestry or name not in definitions:
                raise ValueError(f"Unresolved or recursive definition {name}")
            check_links(definitions[name], definitions, ancestry + (name,))
    for op in ("less-than", "length-equals"):
        if op in rules:
            declared = set(node.get("properties", {})) & set(node.get("required", []))
            if not set(rules[op]) <= declared:
                raise ValueError(f"{op} must reference required fields")
    if "order" in rules and node.get("type") != "array":
        raise ValueError("order requires an array")
    if "derive" in rules and "const" not in node:
        raise ValueError("derive requires a constant")
    for child in node.get("properties", {}).values():
        check_links(child, definitions, ancestry)
    for keyword in ("allOf", "anyOf", "oneOf"):
        for child in node.get(keyword, []):
            check_links(child, definitions, ancestry)
    for keyword in ("items", "if", "then", "else"):
        if keyword in node:
            check_links(node[keyword], definitions, ancestry)


def sections(node, definitions):
    if not isinstance(node, dict):
        return
    if "$ref" in node:
        name = definition(node["$ref"])
        yield from sections(definitions[name], definitions)
    yield node
    for keyword in ("allOf", "anyOf", "oneOf"):
        for child in node.get(keyword, []):
            yield from sections(child, definitions)


def compile_fields(branch, definitions):
    fields = {}
    for section in sections(branch, definitions):
        for name, option in section.get("properties", {}).items():
            if option is False:
                continue
            field = fields.setdefault(name, {})
            for spec in sections(option, definitions):
                for key in ("type", "const"):
                    if key in spec and field.setdefault(key, spec[key]) != spec[key]:
                        raise ValueError(f"Conflicting {key} for --{name}")
                for key, value in spec.get("x-cli", {}).items():
                    if field.setdefault(key, value) != value:
                        raise ValueError(f"Conflicting {key} for --{name}")
    return fields


def decode(token, field, grammar):
    if token is True or field["type"] == "string":
        return token
    kind = field["type"]
    if kind == "boolean":
        if token not in grammar[kind]:
            raise ValueError("Invalid boolean")
        return grammar[kind][token]
    if not re.fullmatch(grammar[kind], token):
        raise ValueError(f"Invalid {kind}")
    value = int(token) if kind == "integer" else float(token)
    if not math.isfinite(value) or Decimal(str(value)) != Decimal(token):
        raise ValueError("Inexact or non-finite value")
    if value == int(value) and abs(value) > grammar["max-safe-integer"]:
        raise ValueError("Integer outside the exact range")
    return value


class Contract:
    @classmethod
    @cache
    @contract_errors()
    def from_root(cls, root):
        return cls(contract_path(root))

    def __init__(self, path):
        self.path = path
        self.document = load_yaml(path)
        contract_schema().validate(self.document)
        self.executable = executable_name(path.parent)
        doc = compile_schema(self.document, self.executable)
        Draft202012Validator.check_schema(doc)
        self.defs = doc["$defs"]
        self.validator = Validator(doc)
        self.grammar = GRAMMAR
        self.branches = {}
        self.names = set()
        for name, spec in self.defs.items():
            check_links(spec, self.defs, (name,))
        source = record_fields(self.defs["source"], require_all=False)
        self.runtime = self.runtime_settings()
        for kind in ("name", "value", "integer", "number"):
            re.compile(self.grammar[kind])
        for ref in doc["oneOf"]:
            name = definition(ref["$ref"])
            fields = self.branch_fields(name, source)
            self.names.update(fields)
            self.branches[name] = (fields, self.validator.evolve(schema=ref))
        if set(self.grammar["switches"]) - self.names:
            raise ValueError("Missing discovery switch")

    def branch_fields(self, name, source):
        node = self.defs[name]
        binding = node.get("x-cli", {})
        closed = node.get("unevaluatedProperties") is False or node.get("additionalProperties") is False
        if not binding.get("action") or not closed:
            raise ValueError(f"Branch {name} needs an action and a closed option set")
        fields = compile_fields(node, self.defs)
        switches = fields.keys() & set(self.grammar["switches"])
        if binding["action"] == "run":
            if switches:
                raise ValueError(f"Unexpected discovery switch in {name}")
            if "kind" in source or "input-kind" in binding:
                kind = source.get("kind")
                if not isinstance(kind, dict) or binding.get("input-kind") not in kind.get("enum", []):
                    raise ValueError(f"Unknown input kind in {name}")
        elif (switches != {binding["action"]} or not switches.issubset(node.get("required", []))
              or "input-kind" in binding):
            raise ValueError(f"Discovery switch mismatch in {name}")
        for flag, field in fields.items():
            flag_name(self.grammar["prefix"] + flag)
            if flag in self.grammar["switches"]:
                if field.get("const") is not True:
                    raise ValueError(f"Switch --{flag} must have const true")
            elif field.get("type") not in ("integer", "number", "string", "boolean"):
                raise ValueError(f"Missing scalar type for --{flag}")
            if "probe" in field:
                fact = source.get(field["probe"]["field"], {})
                numeric = ("integer", "number")
                fact_types = {s.get("type") for s in sections(fact, self.defs)}
                if field.get("type") not in numeric or not fact_types.intersection(numeric):
                    raise ValueError(f"Invalid source comparison for --{flag}")
        return fields

    def runtime_settings(self):
        fields = record_fields(self.defs["runtime"], require_all=True)
        settings = {key: deepcopy(spec["const"]) for key, spec in fields.items()}
        known = {f"#/$defs/{name}" for name in self.defs}
        for ref in local_references(settings):
            if ref not in known:
                raise ValueError(f"Unknown runtime reference {ref}")
        self.validate_runtime(settings)
        return settings

    def validate_runtime(self, settings):
        self.validator.evolve(schema=self.defs["runtime"]).validate(settings)

    def parse(self, tokens):
        return self.parse_options(tokenize(tokens, self.names))

    @contract_errors()
    def parse_options(self, raw):
        matches = []
        failures = []
        for name, (fields, validator) in self.branches.items():
            if not raw.keys() <= fields.keys():
                continue
            try:
                options = {key: decode(token, fields[key], self.grammar) for key, token in raw.items()}
            except (ValueError, OverflowError):
                continue
            error = next(validator.iter_errors(options), None)
            if error is None:
                matches.append((name, options))
            elif not any(key in options and "const" in field and options[key] != field["const"]
                         for key, field in fields.items()):
                failures.append(error.message)
        if not matches:
            raise ValueError(failures[0] if failures else "Invalid option combination or value")
        if len(matches) != 1:
            raise ValueError("Ambiguous command")
        name, options = matches[0]
        self.validator.validate(options)
        for flag, field in self.branches[name][0].items():
            if field.get("derive"):
                options[flag] = field["const"]
        return name, options

    def bind(self, tokens, facts):
        name, options = self.parse(tokens)
        return self.bind_options(name, options, facts)

    def bind_options(self, name, options, facts):
        binding = self.defs[name]["x-cli"]
        if binding["action"] != "run":
            return name, options
        self.validator.evolve(schema=self.defs["source"]).validate(facts)
        if "input-kind" in binding and facts.get("kind") != binding["input-kind"]:
            raise ValueError("Input kind mismatch")
        for flag, field in self.branches[name][0].items():
            if flag not in options or "probe" not in field:
                continue
            probe = field["probe"]
            bound = facts.get(probe["field"])
            if type(bound) not in (int, float) or not math.isfinite(bound):
                raise ValueError(f"Missing or invalid source fact {probe['field']}")
            operator = probe["operator"]
            if operator == "clip":
                options[flag] = min(options[flag], bound)
            elif options[flag] > bound or (operator == "lt" and options[flag] == bound):
                raise ValueError(f"Out of range --{flag}")
        self.validator.validate(options)
        return name, options

    def check_command(self, command, declared=None):
        names = self.names if declared is None else self.names & declared
        raw, quoted = read_command(command, self.executable, names)
        name, options = self.parse_options(raw)
        for key in raw:
            if isinstance(options[key], str) != (key in quoted):
                requirement = "double quotes" if isinstance(options[key], str) else "an unquoted value"
                raise ValueError(f"--{key} requires {requirement}")
        return name, options

    def check_text(self, text, declared=None):
        count = 0
        for line, command in written_commands(text, self.executable):
            try:
                self.check_command(command, declared)
            except ValueError as error:
                raise ValueError(f"Line {line}: {error}") from error
            count += 1
        return count

    @contract_errors()
    def check_examples(self):
        for name, spec in self.defs.items():
            for example in spec.get("examples", []):
                self.validator.evolve(schema=spec).validate(example)
        facts = {item["kind"]: item for item in self.defs["source"].get("examples", []) if "kind" in item}
        count = 0
        for name in self.branches:
            binding = self.defs[name].get("x-cli", {})
            for index, example in enumerate(binding["examples"], 1):
                try:
                    selected, options = self.check_command(example)
                    if selected != name:
                        raise ValueError(f"Example selects {selected}")
                    if "input-kind" in binding:
                        kind = binding["input-kind"]
                        if kind not in facts:
                            raise ValueError(f"Missing example input facts for {kind}")
                        self.bind_options(selected, options, facts[kind])
                except ValueError as error:
                    raise ValueError(f"{name} example {index} failed: {error}") from error
                count += 1
        return count
