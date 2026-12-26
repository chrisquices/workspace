// @description Require a regular contract.yaml directly inside the project.

#include "project.hpp"

namespace cli {
void require_contract_yaml_at_project_root(Project &p) { p.requireFile("contract.yaml"); }
}
