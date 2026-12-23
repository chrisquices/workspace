// @description The workspace agent protocol must exist as a regular file at skills/load-agent-protocol/SKILL.md.

#include "skill_routing.hpp"

namespace workspace {
void require_existing_agent_protocol_file(const Skills &index, const Report &report) {
    auto path = index.root.parent_path() / protocolPath;
    if (!index.documents.contains(path))
        report(path, "Restore the agent protocol as a regular SKILL.md file at this exact path.");
}
}
