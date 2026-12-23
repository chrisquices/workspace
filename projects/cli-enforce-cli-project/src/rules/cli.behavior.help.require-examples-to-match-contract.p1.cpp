// @description Each example command in --help must use arguments allowed by contract.yaml.

#include "project.hpp"

namespace cli {
void require_examples_to_match_contract(Project &p) { p.examples(false); }
}
