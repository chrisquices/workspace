from helpers.paths import Finding, has_file
from helpers.skills import agent_folders


def check(workspace):
    for folder in agent_folders(workspace):
        if not has_file(folder, "openai.yaml"):
            yield Finding(folder / "openai.yaml", "An agents/ folder requires a regular file named exactly "
                          "openai.yaml. Give it an interface with display_name and short_description.")
