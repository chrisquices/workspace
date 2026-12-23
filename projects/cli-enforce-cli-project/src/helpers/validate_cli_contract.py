from contextlib import contextmanager
from decimal import Decimal
from functools import cache
import json
import math
import re

from jsonschema import Draft202012Validator, SchemaError, ValidationError, validators
from ruamel.yaml import YAML
from ruamel.yaml.error import YAMLError

from helpers.parse_cli_arguments import (
    GRAMMAR, TOOL, executable_name, tokenize,
)
from helpers.resolve_contract_expressions import Constructor, Expression, resolve, tagged
from helpers.build_contract_options import bind_values, branches, prepare


@contextmanager
def contract_errors():
    try:
        yield
    except (SchemaError, ValidationError) as error:
        raise ValueError(f"{error.json_path}  {error.message}") from error
    except (KeyError, TypeError, OverflowError, re.error, YAMLError) as error:
        raise ValueError(f"Invalid contract: {error}") from error


def contract_path(root):
    path = root / "contract.yaml"
    if path.is_symlink() or not path.is_file():
        raise ValueError("Expected a regular contract.yaml file at the project root.")
    return path


@cache
def read_yaml(path):
    return parse_yaml(path, path.read_text(encoding="utf-8-sig"))


def parse_yaml(path, source):
    yaml = YAML(typ="safe", pure=True)
    yaml.Constructor = Constructor
    try:
        tree = yaml.compose(source)
        document = yaml.constructor.construct_document(tree) if tree else None
        json.dumps(document, allow_nan=False)
    except (TypeError, ValueError, YAMLError, RecursionError) as error:
        raise ValueError(f"{path.name}: {error}") from error
    return document, tree, source.splitlines()


@cache
def load_yaml(path):
    return resolve(read_yaml(path)[0])


@cache
def read_contract(path):
    document, tree, lines = read_yaml(path)
    try:
        return prepare(document), tree, lines
    except (TypeError, ValueError, RecursionError) as error:
        raise ValueError(f"{path.name}: {error}") from error


def defer_inputs(check):
    def validate(validator, rule, instance, schema):
        if not isinstance(instance, Expression):
            yield from check(validator, rule, instance, schema)
    return validate


# Pending expressions acquire their types when their input values become available.
ContractValidator = validators.extend(Draft202012Validator, {
    key: defer_inputs(check) for key, check in Draft202012Validator.VALIDATORS.items()
})


@cache
def contract_schema():
    return ContractValidator(load_yaml(TOOL / "helpers/cli-contract.schema.yaml"))


def compile_schema(document, shared_types):
    metadata = document["metadata"]
    commands = {
        name: {
            "type": "object",
            "required": [name],
            "properties": {name: {"const": True, "description": description}},
            "additionalProperties": False,
        }
        for name, description in GRAMMAR["switches"].items()
    }
    commands.update(branches(document, shared_types))
    return {
        "$id": metadata["id"],
        "title": metadata["title"],
        "description": metadata["description"],
        "type": "object",
        "oneOf": [{"$ref": f"#/$defs/{name}"} for name in commands],
        "$defs": commands,
    }


def decode(token, field, grammar):
    if "anyOf" in field:
        field, literals = field["anyOf"]
        if token in literals["enum"]:
            return token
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

    def __init__(self, path, *, document=None):
        self.path = path
        self.document = read_contract(path)[0] if document is None else document
        contract_schema().validate(self.document)
        self.dynamic = any(tagged(self.document))
        self.executable = executable_name(path.parent)
        self.grammar = GRAMMAR
        self.groups = {group["when-type"]: group for group in self.document["options"] if "when-type" in group}
        shared_types = contract_schema().schema["$defs"]
        doc = compile_schema(self.document, shared_types)
        Draft202012Validator.check_schema(doc)
        self.validator = Draft202012Validator(doc)
        self.branches = {
            name: (command["properties"], self.validator.evolve(schema=command))
            for name, command in doc["$defs"].items()
        }
        self.names = {flag for fields, _ in self.branches.values() for flag in fields}

    def parse(self, tokens):
        return self.parse_options(tokenize(tokens, self.names))

    def required_order(self, branch=None):
        prefix = self.grammar["prefix"]
        if branch is None:
            names = (item["name"] for item in self.document["options"] if "name" in item)
            label = "Required global order" if self.groups else "Required order"
        else:
            names = self.branches[branch][0]
            label = f"Required order for {branch}" if self.groups else "Required order"
        return label + ": " + ", ".join(prefix + key for key in names) + "."

    def for_command(self, name, options):
        if not self.dynamic or name in self.grammar["switches"]:
            return self
        document = bind_values(self.document, name, options)
        return self if document is self.document else Contract(self.path, document=document)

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
            command = self
            if name not in self.grammar["switches"]:
                if "type" in raw and "const" in fields.get("type", {}) and fields["type"]["const"] != raw["type"]:
                    continue
                for key in fields:
                    if key not in raw:
                        raise ValueError(f"Missing required option --{key}")
                for position, (expected, received) in enumerate(zip(fields, raw), 1):
                    if expected != received:
                        prefix = self.grammar["prefix"]
                        raise ValueError(self.grammar["invalid-option-order"]["message"].format(
                            position=position, expected=prefix + expected, received=prefix + received,
                            order=self.required_order(name)))
                command = self.for_command(name, options)
                validator = command.branches[name][1]
            error = next(validator.iter_errors(options), None)
            if error is None:
                matches.append((command, name, options))
            elif not any(key in options and "const" in field and options[key] != field["const"]
                         for key, field in fields.items()):
                message = error.context[0].message if error.validator == "anyOf" and error.context else error.message
                failures.append(f"--{error.path[0]}  {message}" if error.path else message)
        if not matches:
            raise ValueError(failures[0] if failures else "Invalid option combination or value")
        if len(matches) != 1:
            raise ValueError("Ambiguous command")
        command, name, options = matches[0]
        command.validator.validate(options)
        return name, options


def json_value(value):
    if isinstance(value, Expression):
        return {"!jsonata": str(value)}
    if isinstance(value, list):
        return [json_value(item) for item in value]
    if isinstance(value, dict):
        return {key: json_value(item) for key, item in value.items()}
    return value
