"""Read one response from a completed CLI invocation and check its exit status."""

import json

from helpers.command import ERRORS, EXIT_CODES, GRAMMAR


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
    if not isinstance(body, dict) or body.keys() != {"result", "error"}:
        raise ValueError("The response must contain exactly result and error.")
    result, error = body["result"], body["error"]
    if error is None:
        if result is not None and not isinstance(result, dict):
            raise ValueError("A successful result must be an object or null.")
        expected = EXIT_CODES["success"]
    else:
        if result is not None or not isinstance(error, dict) or error.keys() != {"id", "message"}:
            raise ValueError("Failures require a null result and an error containing only id and message.")
        if not isinstance(error["id"], str) or error["id"] not in ERRORS:
            raise ValueError("Use an error ID registered in command-line.json.")
        if not isinstance(error["message"], str) or not error["message"].strip():
            raise ValueError("An error message is required.")
        expected = ERRORS[error["id"]]
    if process.returncode != expected:
        raise ValueError(f"The response requires exit code {expected}, got {process.returncode}.")
    return body


def check_unknown_option(process, option):
    error = read_response(process)["error"]
    expected = GRAMMAR["unknown-option"]["message"].format(option=option)
    if error != {"id": "unknown-option", "message": expected}:
        raise ValueError(f"Expected an unknown-option error with message {expected!r}.")
