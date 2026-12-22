from helpers.paths import Finding, entries
from helpers.skills import agent_folders


def check(workspace):
    for folder in agent_folders(workspace):
        for item in entries(folder):
            if item.name != "openai.yaml":
                yield Finding(item, "Only openai.yaml belongs in agents/. Move this entry out of agents/ "
                              "and keep any skill guidance under references/.")
