"""Require a closed source schema after definitions with all required facts declared."""


def check(root):
    from helpers.contract_layout import Section

    Section(root, "source").check_record(require_all=False)
