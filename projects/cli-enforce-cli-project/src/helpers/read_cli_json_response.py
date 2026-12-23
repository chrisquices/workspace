"""Decode one unambiguous JSON document from standard output."""

import json


UNKNOWN_OPTION = "--invalid-cli-project-option"


def unique_object(pairs):
    result = dict(pairs)
    if len(result) != len(pairs):
        raise ValueError("Duplicate JSON key in the response.")
    return result


def reject_constant(value):
    raise ValueError(f"Invalid JSON number {value}.")


def read_response(process):
    try:
        body = json.loads(process.stdout.decode("utf-8"), object_pairs_hook=unique_object,
                          parse_constant=reject_constant)
    except (UnicodeError, json.JSONDecodeError, RecursionError) as error:
        raise ValueError("Write exactly one UTF-8 JSON response to stdout.") from error
    if not isinstance(body, dict):
        raise ValueError("Expected a JSON object on stdout.")
    return body
