// @description Every skill with an agents folder must have a regular file named openai.yaml inside it.

#include "skill_directories.hpp"

namespace workspace {
void require_openai_yaml_inside_agents(const Skills &index, const Report &report) {
    for (const auto &[folder, items] : index.agents)
        if (!has(items, "openai.yaml", fs::file_type::regular))
            report(folder / "openai.yaml", "Create openai.yaml inside the skill’s agents folder.");
}
}
