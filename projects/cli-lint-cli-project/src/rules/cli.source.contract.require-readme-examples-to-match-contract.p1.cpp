// @description Every CLI command shown in the root README.md must use arguments allowed by contract.yaml.

#include "project.hpp"

namespace cli {
void require_readme_examples_to_match_contract(Project &p) {
    if (p.file("README.md"))
        p.examples(true);
}
}
