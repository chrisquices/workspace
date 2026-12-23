"""Identify private key blocks in tracked source and build files."""

import re

from helpers.scan import check_content


PRIVATE_KEY = re.compile(r"-----BEGIN (?:[A-Z0-9]+ )*PRIVATE KEY(?: BLOCK)?-----")


def find_offsets(source, path):
    return (match.start() for match in PRIVATE_KEY.finditer(source))


def check(root):
    return check_content(root, find_offsets, "Remove the private key and rotate it if it was exposed.")
