# @description Options in contract.yaml must not declare required or optional because every option is mandatory.


def check(root):
    from helpers.inspect_contract_yaml import reject_option_properties

    reject_option_properties(root, {"required", "optional"})
