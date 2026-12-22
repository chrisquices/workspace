from pathlib import Path

from helpers.documents import read_links
from helpers.markdown import file_exists, local_path
from helpers.paths import Finding, has_file


def check(workspace):
    if not has_file(workspace, "AGENTS.md"):
        return
    path = workspace / "AGENTS.md"
    links = read_links(path, skill=False)
    if isinstance(links, Finding):
        return
    protocol = Path("skills/load-agent-protocol/SKILL.md")
    if not any(local_path(link) == protocol for _, link in links):
        yield Finding(path, f"Link to [Load Agent Protocol](./{protocol}) in AGENTS.md. "
                      "Put the link in the instructions outside code blocks and inline code.")
    elif not file_exists(workspace, protocol):
        yield Finding(workspace / protocol, "Restore the agent protocol as a regular SKILL.md file at this path "
                      "so the workspace entry point can load it.")
