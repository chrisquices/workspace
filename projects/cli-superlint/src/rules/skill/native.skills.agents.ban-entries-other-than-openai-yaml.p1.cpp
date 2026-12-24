// @description The only entry allowed inside a skill’s agents folder is openai.yaml.

#include "skill_directories.hpp"

namespace workspace {
void ban_entries_other_than_openai_yaml(const Skills &index, const Report &report) {
    for (const auto &[folder, items] : index.agents)
        for (const auto &[name, type] : items)
            if (name != "openai.yaml")
                report(folder / name, "Move this entry out of agents/. Only openai.yaml belongs here.");
}
}
