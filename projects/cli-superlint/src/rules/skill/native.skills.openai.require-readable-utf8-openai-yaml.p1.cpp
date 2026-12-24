// @description Every existing agents/openai.yaml in a skill must be readable as UTF-8.

#include "skill_routing.hpp"

namespace workspace {
void require_readable_utf8_openai_yaml(const Skills &index, const Report &report) {
    for (const auto &[path, doc] : index.interfaces)
        if (!doc)
            report(path, "Check read permissions and save openai.yaml as UTF-8.");
}
}
