"""Require a metadata.yaml file directly inside each project."""

from helpers.metadata import metadata_file


def check(project):
    if metadata_file(project) is None:
        raise ValueError("Expected a regular metadata.yaml file.")
