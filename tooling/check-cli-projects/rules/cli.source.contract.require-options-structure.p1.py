"""Require the ordered options list after metadata as the final section."""


def check(root):
    from helpers.layout import Section

    Section(root, "options")
