from helpers.paths import Finding, has_file


def check(workspace):
    if not has_file(workspace, "AGENTS.md"):
        yield Finding(workspace / "AGENTS.md", "Restore a regular AGENTS.md file at the workspace root. "
                      "Use this exact capitalization so agents can find the workspace instructions.")
