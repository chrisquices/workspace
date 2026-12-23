// @description The project root must contain a file named contract.yaml.

#include "project.hpp"

namespace cli {
void require_contract_yaml_at_project_root(Project &p) { p.requireFile("contract.yaml"); }
}
