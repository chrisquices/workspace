# @description Every CLI command shown in the root README.md must use arguments allowed by contract.yaml.

from helpers.validate_command_examples import validate_examples


TARGET = "README.md"


def check(root):
    path = root / "README.md"
    if path.is_symlink() or not path.is_file():
        return
    validate_examples(root, root.name.removeprefix("cli-"), path.read_text(encoding="utf-8-sig"),
                      path.name, markdown=True)
