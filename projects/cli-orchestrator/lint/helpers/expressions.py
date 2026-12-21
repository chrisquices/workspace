"""Resolve explicitly tagged YAML values against the full document using JavaScriptCore."""

import ctypes as c
from copy import deepcopy
from functools import cache
import json
from pathlib import Path

from ruamel.yaml.constructor import SafeConstructor


ENGINE = Path(__file__).resolve().parents[2] / "jsonata"


class Expression(str):
    """Keep tagged source distinguishable from ordinary strings until evaluation."""


class Constructor(SafeConstructor):
    pass


def expression(loader, node):
    if node.id != "scalar" or not node.value.strip():
        raise ValueError(f"Line {node.start_mark.line + 1}: !jsonata needs a nonempty expression.")
    return Expression(loader.construct_scalar(node))


Constructor.add_constructor("!jsonata", expression)


@cache
def javascript_core():
    api = c.CDLL("/System/Library/Frameworks/JavaScriptCore.framework/JavaScriptCore")
    ref = c.c_void_p

    def bind(name, result, *params):
        function = getattr(api, name)
        function.restype = result
        function.argtypes = params

    bind("JSGlobalContextCreate", ref, ref)
    bind("JSGlobalContextRelease", None, ref)
    bind("JSStringCreateWithUTF8CString", ref, c.c_char_p)
    bind("JSStringRelease", None, ref)
    bind("JSStringGetMaximumUTF8CStringSize", c.c_size_t, ref)
    bind("JSStringGetUTF8CString", c.c_size_t, ref, c.c_char_p, c.c_size_t)
    bind("JSEvaluateScript", ref, ref, ref, ref, ref, c.c_int, c.POINTER(ref))
    bind("JSValueMakeFromJSONString", ref, ref, ref)
    bind("JSObjectCallAsFunction", ref, ref, ref, ref, c.c_size_t, c.POINTER(ref), c.POINTER(ref))
    bind("JSValueToStringCopy", ref, ref, ref, c.POINTER(ref))
    return api


@cache
def engine_source():
    return (ENGINE / "jsonata.min.js").read_bytes() + b"\n" + (ENGINE / "resolve.js").read_bytes() + b"\nrun;"


def evaluate(payload):
    api = javascript_core()
    context = api.JSGlobalContextCreate(None)
    exception = c.c_void_p()

    def text(value):
        string = api.JSValueToStringCopy(context, value, None)
        try:
            buffer = c.create_string_buffer(api.JSStringGetMaximumUTF8CStringSize(string))
            api.JSStringGetUTF8CString(string, buffer, len(buffer))
            return buffer.value.decode()
        finally:
            api.JSStringRelease(string)

    def script(source):
        string = api.JSStringCreateWithUTF8CString(source)
        try:
            result = api.JSEvaluateScript(context, string, None, None, 1, c.byref(exception))
            if exception.value:
                raise ValueError(text(exception.value))
            return result
        finally:
            api.JSStringRelease(string)

    try:
        function = script(engine_source())
        data = api.JSStringCreateWithUTF8CString(json.dumps(payload, allow_nan=False).encode())
        try:
            argument = c.c_void_p(api.JSValueMakeFromJSONString(context, data))
        finally:
            api.JSStringRelease(data)
        if not argument.value:
            raise ValueError("Invalid JSONata input document")
        api.JSObjectCallAsFunction(context, function, None, 1, c.byref(argument), c.byref(exception))
        if exception.value:
            raise ValueError(text(exception.value))
        reply = json.loads(text(script(b"response")))
        if "error" in reply:
            raise ValueError(reply["error"])
        return reply["results"]
    finally:
        api.JSGlobalContextRelease(context)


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
