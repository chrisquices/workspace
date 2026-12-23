// @description The workspace AGENTS.md must link to skills/load-agent-protocol/SKILL.md outside code blocks and inline code.

#include "skill_routing.hpp"

namespace workspace {
void require_load_agent_protocol_link(const Skills &index, const Report &report) {
    auto path = index.root.parent_path() / "AGENTS.md";
    auto it = index.markdown.find(path);
    if (it == index.markdown.end() || !it->second)
        return;
    for (const auto &link : it->second->links)
        if (link.local == protocolPath)
            return;
    report(path, "Add [Load Agent Protocol](./" + protocolPath.string() + ") outside code examples.");
}
}
