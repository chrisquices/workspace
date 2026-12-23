# @description Options in contract.yaml must not declare default or default-value.


def check(root):
    from helpers.inspect_contract_yaml import reject_option_properties

    reject_option_properties(root, {"default", "default-value"})
