// @description Require valid YAML and complete, correctly typed project metadata. Use [] for empty lists.

#include "project.hpp"

namespace cli {
void require_project_contract_to_match_schema(Project &p) { validateProjectSchema(p.doc()); }
}
