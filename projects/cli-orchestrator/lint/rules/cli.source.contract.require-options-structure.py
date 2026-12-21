"""Require the ordered options list after metadata as the final section."""


def check(root):
    from helpers.contract_layout import Section

    Section(root, "options")
