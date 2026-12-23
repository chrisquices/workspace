"""Resolve tagged contract values using the workspace's JSONata package."""

from copy import deepcopy
import json
import subprocess
import sys

from ruamel.yaml.constructor import SafeConstructor

from helpers.parse_cli_arguments import TOOL


class Expression(str):
    """Keep tagged source distinguishable from ordinary strings until evaluation."""


class Constructor(SafeConstructor):
    pass


def expression(loader, node):
    if node.id != "scalar" or not node.value.strip():
        raise ValueError(f"Line {node.start_mark.line + 1}: !jsonata needs a nonempty expression.")
    return Expression(loader.construct_scalar(node))


Constructor.add_constructor("!jsonata", expression)


def evaluate(payload):
    node = TOOL / "runtime/node" if getattr(sys, "frozen", False) else "node"
    try:
        result = subprocess.run(
            [node, TOOL / "helpers/resolve-expressions.mjs"],
            input=json.dumps(payload, allow_nan=False), text=True, capture_output=True, timeout=15,
        )
    except subprocess.TimeoutExpired as error:
        raise RuntimeError("JSONata contract evaluation timed out.") from error
    if result.returncode:
        raise RuntimeError(result.stderr.strip() or "Could not run the JSONata resolver.")
    reply = json.loads(result.stdout)
    if "error" in reply:
        raise ValueError(reply["error"])
    return reply["results"]


def tagged(value, path=()):
    if isinstance(value, Expression):
        yield path, value
    elif isinstance(value, list):
        for index, item in enumerate(value):
            yield from tagged(item, (*path, index))
    elif isinstance(value, dict):
        for key, item in value.items():
            yield from tagged(item, (*path, key))


def expression_tags(document, active=None):
    return [dict(path=path, source=source, active=active is None or active(path))
            for path, source in tagged(document)]


def resolve(document, *, pending=(), inputs=(), active=None):
    """Return a copy with resolved values, leaving inputs explicitly marked pending for later."""
    tags = expression_tags(document, active)
    if not any(tag["active"] for tag in tags):
        return document
    results = evaluate(dict(document=document, tags=tags, pending=list(pending), inputs=inputs))
    resolved = deepcopy(document)
    for path, value in results:
        if not path:
            return value
        parent = resolved
        for key in path[:-1]:
            parent = parent[key]
        parent[path[-1]] = value
    return resolved
