"""Require a closed runtime section after source with explicit values for every setting."""


def check(root):
    from helpers.contract_layout import Section

    Section(root, "runtime").check_record(require_all=True)
